import { Effect, Semaphore } from 'effect';
import type {
  ReplicaStorageError,
  StoredRow,
  Table,
  TableChange,
} from '../../../contract/index.js';
import type { Layout } from './stored.js';
import type { RowCodec } from './sync/index.js';

export type Change =
  | { readonly _tag: 'put'; readonly id: string; readonly row: object }
  | { readonly _tag: 'remove'; readonly id: string };

export type Listener = (changes: ReadonlyArray<Change>) => void;

export interface RowsOptions {
  readonly codec: RowCodec<any>;
  readonly versions: {
    readonly versioned: boolean;
    readonly newer: (current: object | undefined, row: object) => boolean;
    readonly kept: <E>(
      rows: ReadonlyArray<object>,
      known: (row: object) => Effect.Effect<object | undefined, E>,
    ) => Effect.Effect<ReadonlyArray<object>, E>;
  };
  readonly layout: Layout;
  readonly table: Effect.Effect<Table, ReplicaStorageError>;
  readonly close: Effect.Effect<void>;
  readonly covered: (id: string, row: object) => boolean;
  readonly meta: (meta: Readonly<Record<string, unknown>>) => void;
  readonly changed: () => void;
}

export interface Missing {
  readonly ids: ReadonlyArray<string>;
  readonly gone: (id: string, row: object) => boolean;
}

export interface Rows {
  readonly size: () => number;
  readonly all: () => Iterable<readonly [id: string, row: object]>;
  readonly begin: () => number;
  readonly watch: (listener: Listener) => () => void;
  readonly write: (
    put: ReadonlyArray<object>,
    remove: ReadonlyArray<string>,
    meta?: Readonly<Record<string, unknown>>,
    missing?: Missing,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly confirm: (
    began: number,
    put: ReadonlyArray<object>,
    remove: ReadonlyArray<string>,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly insert: (
    put: ReadonlyArray<object>,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly update: (
    id: string,
    change: (row: object) => object,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly heard: (change: TableChange) => Effect.Effect<void>;
  readonly load: (
    read: Effect.Effect<ReadonlyArray<StoredRow>, ReplicaStorageError>,
    current: () => boolean,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly reload: (
    read: Effect.Effect<ReadonlyArray<StoredRow>, ReplicaStorageError>,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly prune: Effect.Effect<void>;
  readonly drop: Effect.Effect<void>;
  readonly retire: (forget: () => boolean) => Effect.Effect<boolean>;
}

interface Entry {
  readonly id: string;
  readonly row: object;
}

export const makeRows = (options: RowsOptions): Rows => {
  const { codec, layout } = options;
  const rows = new Map<string, object>();
  const listeners = new Set<Listener>();
  const touched = new Map<string, number>();
  const changedAt = new Map<string, number>();
  const serial = Semaphore.makeUnsafe(1);
  let order = 0;
  let revision = 0;
  let reading = 0;
  let generation = 0;
  let queued = 0;

  const exclusive = <A, E>(effect: Effect.Effect<A, E>) =>
    Effect.suspend(() => {
      queued += 1;
      return Semaphore.withPermit(serial, effect).pipe(
        Effect.ensuring(Effect.sync(() => void (queued -= 1))),
      );
    });

  const isNewer = options.versions.newer;

  const begin = () => (order += 1);

  const mark = (ids: ReadonlyArray<string>, at: number) => {
    for (const id of ids) changedAt.set(id, at);
  };

  const show = (changes: ReadonlyArray<Change>) => {
    if (changes.length === 0) return;
    if (reading > 0) for (const { id } of changes) touched.set(id, revision);
    for (const listener of Array.from(listeners)) listener(changes);
  };

  const publish = (
    put: ReadonlyArray<Entry>,
    remove: ReadonlyArray<string>,
  ) => {
    revision += 1;
    const changes: Array<Change> = [];
    for (const { id, row } of put) {
      if (isNewer(rows.get(id), row)) continue;
      if (options.covered(id, row)) {
        rows.set(id, row);
        changes.push({ _tag: 'put', id, row });
      } else if (rows.delete(id)) changes.push({ _tag: 'remove', id });
    }
    for (const id of remove)
      if (rows.delete(id)) changes.push({ _tag: 'remove', id });
    show(changes);
  };

  const decoded = (stored: ReadonlyArray<StoredRow>) =>
    stored.flatMap(({ id, value }) => {
      const row = layout.fromStored(value);
      return row === undefined ? [] : [{ id, row }];
    });

  const fromDisk = (table: Table, id: string) =>
    Effect.map(table.get(id), (stored) =>
      stored === undefined ? undefined : layout.fromStored(stored.value),
    );

  const known = (table: Table, id: string) =>
    Effect.suspend(() => {
      const found = rows.get(id);
      return found !== undefined ? Effect.succeed(found) : fromDisk(table, id);
    });

  const commit = (
    table: Table,
    put: ReadonlyArray<object>,
    remove: ReadonlyArray<string>,
    meta: Readonly<Record<string, unknown>>,
    missing: Missing | undefined,
    began?: number,
  ) =>
    Effect.gen(function* () {
      const kept = yield* options.versions.kept(put, (row) =>
        known(table, codec.id(row)),
      );
      const removed = [...remove];
      for (const id of missing?.ids ?? []) {
        const current = yield* known(table, id);
        if (current === undefined || missing!.gone(id, current))
          removed.push(id);
      }
      yield* Effect.uninterruptible(
        Effect.andThen(
          table.write({
            put: kept.map(layout.toStored),
            remove: removed,
            meta,
          }),
          Effect.sync(() => {
            options.meta(meta);
            mark([...kept.map(codec.id), ...removed], began ?? begin());
            publish(
              kept.map((row) => ({ id: codec.id(row), row })),
              removed,
            );
            options.changed();
          }),
        ),
      );
    });

  const write: Rows['write'] = (put, remove, meta = {}, missing) =>
    exclusive(
      Effect.flatMap(options.table, (table) =>
        commit(table, put, remove, meta, missing),
      ),
    );

  const confirm: Rows['confirm'] = (began, put, remove) =>
    exclusive(
      Effect.flatMap(options.table, (table) => {
        const current = put.filter(
          (row) =>
            options.versions.versioned ||
            (changedAt.get(codec.id(row)) ?? 0) < began,
        );
        return commit(table, current, remove, {}, undefined, began);
      }),
    );

  const insert: Rows['insert'] = (put) =>
    exclusive(
      Effect.gen(function* () {
        const table = yield* options.table;
        const missing: Array<object> = [];
        for (const row of put)
          if ((yield* known(table, codec.id(row))) === undefined)
            missing.push(row);
        yield* commit(table, missing, [], {}, undefined);
      }),
    );

  const update: Rows['update'] = (id, change) =>
    exclusive(
      Effect.gen(function* () {
        const table = yield* options.table;
        const current = yield* fromDisk(table, id);
        if (current === undefined) return;
        yield* commit(table, [change(current)], [], {}, undefined);
      }),
    );

  const heard = (change: TableChange) =>
    exclusive(
      Effect.sync(() => {
        options.meta(change.meta);
        mark([...change.put.map(({ id }) => id), ...change.remove], begin());
        publish(decoded(change.put), change.remove);
        options.changed();
      }),
    );

  const since = <A, E>(
    read: Effect.Effect<A, E>,
    apply: (value: A, newer: (id: string) => boolean) => void,
  ) =>
    Effect.suspend(() => {
      const start = revision;
      const opened = generation;
      reading += 1;
      return Effect.flatMap(read, (value) =>
        exclusive(
          Effect.sync(() => {
            if (opened !== generation) return;
            apply(value, (id) => (touched.get(id) ?? -1) > start);
          }),
        ),
      ).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            reading -= 1;
            if (reading === 0) touched.clear();
          }),
        ),
      );
    });

  const load: Rows['load'] = (read, current) =>
    since(read, (stored, newer) => {
      if (!current()) return;
      publish(
        decoded(stored).filter(({ id }) => !newer(id)),
        [],
      );
    });

  const reload: Rows['reload'] = (read) =>
    since(read, (stored, newer) => {
      const found = decoded(stored);
      const seen = new Set(found.map(({ id }) => id));
      publish(
        found.filter(({ id }) => !newer(id)),
        [...rows.keys()].filter((id) => !seen.has(id) && !newer(id)),
      );
    });

  const prune = exclusive(
    Effect.sync(() => {
      const dropped: Array<Change> = [];
      for (const [id, row] of rows)
        if (!options.covered(id, row)) {
          rows.delete(id);
          dropped.push({ _tag: 'remove', id });
        }
      show(dropped);
    }),
  );

  const drop = exclusive(
    Effect.andThen(
      options.close,
      Effect.sync(() => {
        generation += 1;
        const removed = Array.from(rows.keys(), (id) => ({
          _tag: 'remove' as const,
          id,
        }));
        rows.clear();
        show(removed);
      }),
    ),
  );

  return {
    size: () => rows.size,
    all: () => rows.entries(),
    begin,
    watch: (listener) => {
      listeners.add(listener);
      listener(
        Array.from(rows, ([id, row]) => ({ _tag: 'put' as const, id, row })),
      );
      return () => void listeners.delete(listener);
    },
    write,
    confirm,
    insert,
    update,
    heard,
    load,
    reload,
    prune,
    drop,
    retire: (forget) =>
      exclusive(
        Effect.andThen(
          options.close,
          Effect.sync(() => queued === 1 && forget()),
        ),
      ),
  };
};
