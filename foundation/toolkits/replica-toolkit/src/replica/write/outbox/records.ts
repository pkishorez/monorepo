import { Deferred, Effect, Equal, Exit, Semaphore, Stream } from 'effect';
import {
  ReplicaStorage,
  ReplicaStorageError,
} from '../../../contract/index.js';
import type { ReplicaStorageShape, Table } from '../../../contract/index.js';

export const OUTBOX = '$outbox';

const SHAPE = '1';

const CLEARED = new ReplicaStorageError({
  message: 'everything was cleared before the change was saved',
});

export interface Saved {
  readonly id: string;
  readonly mutation: string;
  readonly queue: string;
  readonly args: unknown;
  readonly status: 'queued' | 'pending' | 'landed' | 'failed';
  readonly error: unknown;
  readonly attempts: number;
  readonly createdAt: number;
  readonly order: number;
}

export interface Records {
  readonly kept: () => ReadonlyArray<Saved>;
  readonly all: () => ReadonlyArray<Saved>;
  readonly refresh: Effect.Effect<void, ReplicaStorageError>;
  readonly add: (
    made: Omit<Saved, 'order'>,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly change: (
    id: string,
    next: (now: Saved, order: number) => Saved | 'remove' | 'leave',
  ) => Effect.Effect<Saved | undefined, ReplicaStorageError>;
  readonly run: Effect.Effect<void>;
}

export interface RecordsNeeds {
  readonly changed: () => void;
  readonly heard: (saved: Saved) => void;
  readonly wait: (failures: number) => Effect.Effect<void>;
}

const byOrder = (left: Saved, right: Saved) =>
  left.order - right.order || (left.id < right.id ? -1 : 1);

const after = (records: Iterable<Saved>) =>
  1 + Math.max(0, ...Array.from(records, ({ order }) => order));

export const makeRecords = (
  storage: Pick<ReplicaStorageShape, 'open' | 'lock'>,
  needs: RecordsNeeds,
): Records => {
  const { changed } = needs;
  const serial = Semaphore.withPermit(Semaphore.makeUnsafe(1));
  const adding = new Map<string, Saved>();
  let known = new Map<string, Saved>();
  let clears = 0;
  let opened = Deferred.makeUnsafe<Table, ReplicaStorageError>();

  const orderAdding = () => {
    let order = after(known.values());
    for (const [id, made] of adding) {
      if (known.has(id)) continue;
      if (made.order !== order) adding.set(id, { ...made, order });
      order += 1;
    }
  };

  const learn = (records: ReadonlyArray<Saved>) => {
    known = new Map(
      records.map((saved) => {
        const before = known.get(saved.id);
        return [saved.id, Equal.equals(before, saved) ? before! : saved];
      }),
    );
    orderAdding();
    changed();
  };

  const withTable = <A>(
    use: (table: Table) => Effect.Effect<A, ReplicaStorageError>,
  ) =>
    serial(
      Effect.flatMap(
        Effect.suspend(() => Deferred.await(opened)),
        use,
      ),
    );

  const reload = (table: Table) =>
    Effect.map(table.read(), (rows) =>
      learn(rows.map(({ value }) => value as Saved)),
    );

  const refresh = withTable(reload);

  const store = (table: Table, put: Saved) =>
    Effect.andThen(
      table.write({ put: [{ id: put.id, value: put }], remove: [], meta: {} }),
      Effect.sync(() => {
        const others = [...known.values()].filter(({ id }) => id !== put.id);
        learn([...others, put]);
      }),
    );

  const remove = (table: Table, id: string) =>
    Effect.andThen(
      table.write({ put: [], remove: [id], meta: {} }),
      Effect.sync(() =>
        learn([...known.values()].filter((saved) => saved.id !== id)),
      ),
    );

  const changing = <A>(
    use: (table: Table) => Effect.Effect<A, ReplicaStorageError>,
  ) =>
    storage.lock(
      `${OUTBOX}/change`,
      withTable((table) =>
        Effect.andThen(
          reload(table),
          Effect.suspend(() => use(table)),
        ),
      ).pipe(Effect.uninterruptible),
    );

  const add: Records['add'] = (made) =>
    Effect.suspend(() => {
      const before = clears;
      adding.set(made.id, { ...made, order: 0 });
      orderAdding();
      changed();
      return changing((table) =>
        before === clears
          ? store(table, { ...made, order: after(known.values()) })
          : Effect.fail(CLEARED),
      ).pipe(
        Effect.onExit((exit) =>
          Effect.sync(() => {
            adding.delete(made.id);
            if (Exit.isFailure(exit)) changed();
          }),
        ),
      );
    });

  const change: Records['change'] = (id, next) =>
    changing((table) =>
      Effect.gen(function* () {
        const now = known.get(id);
        const found =
          now === undefined ? 'leave' : next(now, after(known.values()));
        if (now === undefined || found === 'leave') return undefined;
        if (found === 'remove') {
          yield* remove(table, id);
          return now;
        }
        yield* store(table, found);
        return found;
      }),
    );

  const reopen = Effect.sync(() => {
    opened = Deferred.makeUnsafe();
  });

  const open = Effect.gen(function* () {
    const table = yield* storage.open({
      path: OUTBOX,
      shape: SHAPE,
      indexes: [],
    });
    yield* Effect.forkScoped(
      Stream.runForEach(table.changes, ({ put }) =>
        Effect.suspend(() => {
          for (const { value } of put) needs.heard(value as Saved);
          return Effect.ignore(refresh);
        }),
      ),
      { startImmediately: true },
    );
    yield* reload(table);
    return table;
  });

  const session = Effect.gen(function* () {
    const table = yield* open.pipe(
      Effect.onError((cause) => Deferred.failCause(opened, cause)),
    );
    yield* Deferred.succeed(opened, table);
    yield* table.removed;
    yield* serial(
      Effect.andThen(
        reopen,
        Effect.sync(() => {
          clears += 1;
          learn([]);
        }),
      ),
    );
  });

  const run = Effect.gen(function* () {
    let failures = 0;
    while (true) {
      const exit = yield* Effect.exit(Effect.scoped(session));
      failures = Exit.isSuccess(exit) ? 0 : failures + 1;
      if (Exit.isSuccess(exit)) continue;
      yield* Effect.logWarning(
        '[@kestack/replica-toolkit] changes are not kept on disk',
        exit.cause,
      );
      yield* needs.wait(failures);
      yield* reopen;
    }
  });

  return {
    kept: () => [...known.values()].sort(byOrder),
    all: () => [...new Map([...adding, ...known]).values()].sort(byOrder),
    refresh,
    add,
    change,
    run,
  };
};

export const keepLines = (isKept: (queue: string) => boolean) =>
  Effect.flatMap(ReplicaStorage, (storage) =>
    storage.lock(
      `${OUTBOX}/change`,
      Effect.scoped(
        Effect.gen(function* () {
          const table = yield* storage.open({
            path: OUTBOX,
            shape: SHAPE,
            indexes: [],
          });
          const rows = yield* table.read();
          const remove = rows
            .filter(({ value }) => !isKept((value as Saved).queue))
            .map(({ id }) => id);
          if (remove.length > 0)
            yield* table.write({ put: [], remove, meta: {} });
        }),
      ),
    ),
  );
