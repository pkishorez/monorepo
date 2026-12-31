import { Effect, Queue, Stream } from 'effect';
import { ReplicaStorage } from '../../contract/index.js';
import type { ReplicaStorageShape } from '../../contract/index.js';
import { Outboxes } from './outbox/index.js';

/**
 * One mutation this runtime has not finished with.
 *
 * It is `pending` while it runs and `failed` until it is retried or dismissed; a committed one is gone.
 */
export interface Tx<Tag extends string, Args, E> {
  readonly _tag: Tag;
  readonly id: string;
  readonly status: 'pending' | 'failed';
  readonly args: Args;
  readonly error: E | null;
  readonly attempts: number;
  readonly createdAt: number;
}

/**
 * One change of a mutation with a `queue`, kept on disk until the backend has it.
 *
 * It is `queued` until it is sent, `pending` while it is, and `failed` when the backend refused it. It is `unreadable` when the mutation's `args` no longer fit what was saved, and then its `args` are as they were saved.
 */
export type QueuedTx<Tag extends string, Args, E> =
  | (Omit<Tx<Tag, Args, E>, 'status'> & {
      readonly status: 'queued' | 'pending' | 'failed';
    })
  | (Omit<Tx<Tag, unknown, E>, 'status'> & { readonly status: 'unreadable' });

export type AnyTx = Tx<string, unknown, unknown>;

type ListedTx = AnyTx | QueuedTx<string, unknown, unknown>;

export type Owns = (tag: string) => boolean;

type List = ReadonlyArray<AnyTx>;

interface Book {
  list: List;
  readonly listeners: Set<() => void>;
}

interface Edit<A> {
  readonly list: List;
  readonly found: A;
}

const bookOf = (storage: ReplicaStorageShape): Book =>
  storage.local('@kestack/replica-toolkit/transactions', (): Book => ({
    list: [],
    listeners: new Set(),
  }));

const book = Effect.map(ReplicaStorage, bookOf);

const change = <A>(edit: (list: List) => Edit<A>) =>
  Effect.map(book, (current) => {
    const { list, found } = edit(current.list);
    if (list === current.list) return found;
    current.list = list;
    for (const listener of current.listeners) listener();
    return found;
  });

const unchanged = (list: List): Edit<undefined> => ({
  list,
  found: undefined,
});

const replaced = (list: List, from: AnyTx, to: AnyTx | null) =>
  to === null
    ? list.filter((tx) => tx !== from)
    : list.map((tx) => (tx === from ? to : tx));

const pendingOne = (list: List, id: string) =>
  list.find((tx) => tx.id === id && tx.status === 'pending');

const failedOne = (list: List, owns: Owns, id: string) =>
  list.find((tx) => tx.id === id && tx.status === 'failed' && owns(tx._tag));

const listed = Effect.zipWith(book, Outboxes.list, (current, queued) =>
  [...current.list, ...queued].sort(
    (left, right) => left.createdAt - right.createdAt,
  ),
) as Effect.Effect<ReadonlyArray<ListedTx>, never, ReplicaStorage>;

const sameList = (
  left: ReadonlyArray<ListedTx>,
  right: ReadonlyArray<ListedTx>,
) => left.length === right.length && left.every((tx, at) => tx === right[at]);

const follow = (keep: (tx: ListedTx) => boolean) =>
  Stream.callback<ReadonlyArray<ListedTx>, never, ReplicaStorage>(
    (queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          const current = yield* book;
          const context = yield* Effect.context<ReplicaStorage>();
          const now = () => Effect.runSyncWith(context)(listed).filter(keep);
          const tell = () => void Queue.offerUnsafe(queue, now());
          tell();
          current.listeners.add(tell);
          const deafen = yield* Outboxes.listen(tell);
          return () => {
            current.listeners.delete(tell);
            deafen();
          };
        }),
        (stop) => Effect.sync(stop),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  ).pipe(Stream.changesWith(sameList));

const restarted = (tx: AnyTx): AnyTx => ({
  ...tx,
  status: 'pending',
  error: null,
  attempts: tx.attempts + 1,
});

const failed = (tx: AnyTx, error: unknown): AnyTx => ({
  ...tx,
  status: 'failed',
  error,
});

export const Ledger = {
  open: (tx: AnyTx) => change((list) => unchanged([...list, tx])),
  settle: (id: string) =>
    change((list) => {
      const found = pendingOne(list, id);
      return unchanged(found ? replaced(list, found, null) : list);
    }),
  fail: (id: string, error: unknown) =>
    change((list) => {
      const found = pendingOne(list, id);
      return unchanged(
        found ? replaced(list, found, failed(found, error)) : list,
      );
    }),
  restart: (owns: Owns, id: string) =>
    change((list): Edit<AnyTx | undefined> => {
      const found = failedOne(list, owns, id);
      if (found === undefined) return unchanged(list);
      const again = restarted(found);
      return { list: replaced(list, found, again), found: again };
    }),
  dismiss: (owns: Owns, id: string) =>
    Effect.gen(function* () {
      yield* change((list) => {
        const found = failedOne(list, owns, id);
        return unchanged(found ? replaced(list, found, null) : list);
      });
      const queued = (yield* Outboxes.list).find((tx) => tx.id === id);
      if (queued === undefined || !owns(queued._tag)) return;
      const outbox = yield* Outboxes.sending(queued._tag);
      yield* Effect.ignore(outbox?.dismiss(id) ?? Effect.void, { log: true });
    }),
  tagOf: (id: string) =>
    Effect.map(listed, (list) => list.find((tx) => tx.id === id)?._tag),
  snapshot: (keep: (tx: ListedTx) => boolean) =>
    Effect.map(listed, (list) => list.filter(keep)),
  stream: follow,
};
