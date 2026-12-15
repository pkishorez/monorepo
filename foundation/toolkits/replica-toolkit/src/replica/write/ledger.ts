import { Effect, Queue, Stream } from 'effect';
import { ReplicaStorage } from '../../contract/index.js';
import type { ReplicaStorageShape } from '../../contract/index.js';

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

export type AnyTx = Tx<string, unknown, unknown>;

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

const sameList = (left: List, right: List) =>
  left.length === right.length && left.every((tx, at) => tx === right[at]);

const follow = (keep: (tx: AnyTx) => boolean) =>
  Stream.callback<List, never, ReplicaStorage>(
    (queue) =>
      Effect.acquireRelease(
        Effect.map(book, (current) => {
          const tell = () =>
            void Queue.offerUnsafe(queue, current.list.filter(keep));
          tell();
          current.listeners.add(tell);
          return () => void current.listeners.delete(tell);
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
    change((list) => {
      const found = failedOne(list, owns, id);
      return unchanged(found ? replaced(list, found, null) : list);
    }),
  tagOf: (id: string) =>
    Effect.map(
      book,
      (current) => current.list.find((tx) => tx.id === id)?._tag,
    ),
  snapshot: (keep: (tx: AnyTx) => boolean) =>
    Effect.map(book, (current) => current.list.filter(keep)),
  stream: follow,
};
