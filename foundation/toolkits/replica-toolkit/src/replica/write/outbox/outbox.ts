import { Clock, Effect, FiberSet, Layer, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { ReplicaStorage } from '../../../contract/index.js';
import type {
  ReplicaStorageError,
  ReplicaStorageShape,
  Unsent,
} from '../../../contract/index.js';
import { makeRecords } from './records.js';
import type { Saved } from './records.js';
import { makeSender } from './sender.js';
import type { Sent } from './sender.js';

export interface QueuedTx {
  readonly _tag: string;
  readonly id: string;
  readonly status: 'queued' | 'pending' | 'failed' | 'unreadable';
  readonly args: unknown;
  readonly error: unknown;
  readonly attempts: number;
  readonly createdAt: number;
}

export interface OpenedMutation {
  readonly unsent: (args: unknown) => ReadonlyArray<Unsent>;
  readonly send: (id: string, args: unknown) => Effect.Effect<Sent>;
  readonly reread: (args: unknown) => Effect.Effect<void>;
}

export interface QueuedMutation<Ids> {
  readonly name: string;
  readonly queue: (args: unknown) => string;
  readonly encode: (args: unknown) => unknown;
  readonly decode: (stored: unknown) => Option.Option<unknown>;
  readonly decodeError: (stored: unknown) => unknown;
  readonly open: Effect.Effect<OpenedMutation, never, Ids>;
}

export interface OutboxNeeds {
  readonly unsent: (storage: ReplicaStorageShape) => {
    readonly put: (
      id: string,
      order: number,
      changes: ReadonlyArray<Unsent>,
    ) => void;
    readonly drop: (id: string) => void;
  };
  readonly wait: (failures: number) => Effect.Effect<void>;
}

export type Retried = 'retried' | 'missing' | 'unreadable';

export interface Outbox {
  readonly list: () => ReadonlyArray<QueuedTx>;
  readonly add: (
    mutation: string,
    args: unknown,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly retry: (
    mutation: string,
    id: string,
  ) => Effect.Effect<Retried, ReplicaStorageError>;
  readonly dismiss: (id: string) => Effect.Effect<void, ReplicaStorageError>;
}

interface Outboxes {
  readonly byMutation: Map<string, Outbox>;
  readonly listeners: Set<() => void>;
}

interface Known {
  readonly args: Option.Option<unknown>;
  readonly tx: QueuedTx | null;
}

const WAKE = '@kestack/replica-toolkit/outbox/wake';

const outboxesIn = (storage: ReplicaStorageShape): Outboxes =>
  storage.local('@kestack/replica-toolkit/outbox', () => ({
    byMutation: new Map(),
    listeners: new Set(),
  }));

const outboxes = Effect.map(ReplicaStorage, outboxesIn);

interface Page {
  readonly document?: {
    readonly visibilityState: string;
    readonly addEventListener: (type: string, tell: () => void) => void;
    readonly removeEventListener: (type: string, tell: () => void) => void;
  };
  readonly addEventListener?: (type: string, tell: () => void) => void;
  readonly removeEventListener?: (type: string, tell: () => void) => void;
}

const whenReachable = (tell: () => void) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const page = globalThis as Page;
      const seen = () => {
        if (page.document?.visibilityState === 'visible') tell();
      };
      page.addEventListener?.('online', tell);
      page.document?.addEventListener('visibilitychange', seen);
      return () => {
        page.removeEventListener?.('online', tell);
        page.document?.removeEventListener('visibilitychange', seen);
      };
    }),
    (stop) => Effect.sync(stop),
  );

const openOutbox = <Ids>(
  needs: OutboxNeeds,
  mutations: ReadonlyArray<QueuedMutation<Ids>>,
): Effect.Effect<void, never, Ids | ReplicaStorage | Scope.Scope> =>
  Effect.gen(function* () {
    const storage = yield* ReplicaStorage;
    const here = outboxesIn(storage);
    const overlay = needs.unsent(storage);
    const fork = yield* FiberSet.makeRuntime<never>();
    const opened = new Map<string, QueuedMutation<Ids> & OpenedMutation>();
    for (const mutation of mutations)
      opened.set(mutation.name, { ...mutation, ...(yield* mutation.open) });

    const shown = new Map<string, Saved>();
    const seen = new WeakMap<Saved, Known>();

    const read = (saved: Saved): Known => {
      const found = seen.get(saved);
      if (found !== undefined) return found;
      const mutation = opened.get(saved.mutation);
      const args =
        mutation === undefined ? Option.none() : mutation.decode(saved.args);
      const known: Known = {
        args,
        tx:
          mutation === undefined || saved.status === 'landed'
            ? null
            : {
                _tag: saved.mutation,
                id: saved.id,
                status: Option.isSome(args) ? saved.status : 'unreadable',
                args: Option.getOrElse(args, () => saved.args),
                error:
                  saved.error === null
                    ? null
                    : mutation.decodeError(saved.error),
                attempts: saved.attempts,
                createdAt: saved.createdAt,
              },
      };
      seen.set(saved, known);
      return known;
    };

    const isOurs = ({ mutation }: Saved) => opened.has(mutation);

    const canRead = (saved: Saved) => Option.isSome(read(saved).args);

    const unsentChanges = (saved: Saved): ReadonlyArray<Unsent> => {
      const { args } = read(saved);
      if (Option.isNone(args) || saved.status === 'failed') return [];
      try {
        return opened.get(saved.mutation)!.unsent(args.value);
      } catch {
        return [];
      }
    };

    const show = () => {
      const all = records.all().filter(isOurs);
      const ids = new Set(all.map(({ id }) => id));
      for (const id of shown.keys())
        if (!ids.has(id)) {
          shown.delete(id);
          overlay.drop(id);
        }
      for (const saved of all) {
        if (shown.get(saved.id) === saved) continue;
        shown.set(saved.id, saved);
        const changes = unsentChanges(saved);
        if (changes.length === 0) overlay.drop(saved.id);
        else overlay.put(saved.id, saved.order, changes);
      }
    };

    const changed = () => {
      show();
      for (const listener of here.listeners) listener();
      sender.start();
    };

    const records = makeRecords(storage, {
      changed,
      heard: (saved) => {
        if (saved.status === 'landed') void fork(reread(saved));
      },
      wait: needs.wait,
    });

    const reread = (saved: Saved) =>
      Effect.suspend(() => {
        const mutation = opened.get(saved.mutation);
        const { args } = read(saved);
        return mutation === undefined || Option.isNone(args)
          ? Effect.void
          : mutation.reread(args.value);
      });

    const sender = makeSender({
      records: { ...records, kept: () => records.kept().filter(isOurs) },
      lock: storage.lock,
      wait: needs.wait,
      canSend: canRead,
      send: (saved) =>
        opened
          .get(saved.mutation)!
          .send(saved.id, Option.getOrThrow(read(saved).args)),
      reread,
      fork: (effect) => void fork(effect),
    });

    const wake = Effect.suspend(() => {
      sender.wake();
      return storage.broadcast.send(WAKE, null);
    });

    const add: Outbox['add'] = (name, args) =>
      Effect.gen(function* () {
        const mutation = opened.get(name)!;
        mutation.unsent(args);
        const now = yield* Clock.currentTimeMillis;
        yield* records.add({
          id: globalThis.crypto.randomUUID(),
          mutation: name,
          queue: mutation.queue(args),
          args: mutation.encode(args),
          status: 'queued',
          error: null,
          attempts: 0,
          createdAt: now,
        });
        yield* wake;
      });

    const retry: Outbox['retry'] = (name, id) =>
      Effect.gen(function* () {
        let found: Retried = 'missing';
        yield* records.change(id, (saved, order) => {
          if (saved.mutation !== name) return 'leave';
          if (!canRead(saved)) {
            found = 'unreadable';
            return 'leave';
          }
          if (saved.status !== 'failed') return 'leave';
          found = 'retried';
          return {
            ...saved,
            status: 'queued',
            error: null,
            order,
          };
        });
        yield* wake;
        return found;
      });

    const dismiss: Outbox['dismiss'] = (id) =>
      records.change(id, ({ status }) =>
        status === 'queued' || status === 'failed' ? 'remove' : 'leave',
      );

    const outbox: Outbox = {
      list: () =>
        records.all().flatMap((saved) => {
          const { tx } = read(saved);
          return tx === null ? [] : [tx];
        }),
      add,
      retry,
      dismiss,
    };

    yield* Effect.acquireRelease(
      Effect.sync(() => {
        for (const name of opened.keys()) here.byMutation.set(name, outbox);
      }),
      () =>
        Effect.sync(() => {
          for (const name of opened.keys())
            if (here.byMutation.get(name) === outbox)
              here.byMutation.delete(name);
          for (const { id, mutation } of shown.values())
            if (!here.byMutation.has(mutation)) overlay.drop(id);
          for (const listener of here.listeners) listener();
        }),
    );
    yield* whenReachable(() => void fork(wake));
    yield* Effect.forkScoped(
      Stream.runForEach(storage.broadcast.listen(WAKE), () =>
        Effect.sync(sender.wake),
      ),
      { startImmediately: true },
    );
    yield* Effect.forkScoped(records.run, { startImmediately: true });
  });

export const makeOutbox =
  (needs: OutboxNeeds) =>
  <Ids>(
    mutations: ReadonlyArray<QueuedMutation<Ids>>,
  ): Layer.Layer<never, never, Ids | ReplicaStorage> =>
    Layer.effectDiscard(openOutbox(needs, mutations)) as never;

export const Outboxes = {
  sending: (mutation: string) =>
    Effect.map(outboxes, ({ byMutation }) => byMutation.get(mutation)),
  list: Effect.map(outboxes, ({ byMutation }) =>
    [...new Set(byMutation.values())].flatMap((outbox) => outbox.list()),
  ),
  listen: (tell: () => void) =>
    Effect.map(outboxes, ({ listeners }) => {
      listeners.add(tell);
      return () => void listeners.delete(tell);
    }),
};
