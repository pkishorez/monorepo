import { Effect } from 'effect';

/*
 * Where the Query cache keeps the answers of Queries with `persist`, so they
 * outlive the tab: each answer encoded by its Query's success Schema, under
 * its key. The cache reads them all back once, when it starts, and decodes
 * each the first time its Query is read. A store never fails: one that
 * cannot read or write warns and carries on, as a cache with no store does.
 */

/** One kept answer: its key, its value encoded, and when it arrived. */
export interface StoredAnswer {
  readonly key: string;
  readonly value: unknown;
  readonly at: number;
}

/** Where the Query cache keeps the answers of Queries with `persist`. */
export interface QueryStore {
  /** Every answer kept. */
  readonly load: Effect.Effect<ReadonlyArray<StoredAnswer>>;
  /** Keeps one answer, in place of the one kept for its key. */
  readonly save: (answer: StoredAnswer) => Effect.Effect<void>;
  /** Drops every answer kept. */
  readonly clear: Effect.Effect<void>;
}

/** A store in memory: for tests, and for an app that keeps answers only while it runs. */
const memory = (): QueryStore => {
  const answers = new Map<string, StoredAnswer>();
  return {
    load: Effect.sync(() => [...answers.values()]),
    save: (answer) => Effect.sync(() => void answers.set(answer.key, answer)),
    clear: Effect.sync(() => answers.clear()),
  };
};

const STORE = 'answers';

/** Runs `use`, warning and giving `fallback` if it fails. */
const quietly = <T>(fallback: T, use: () => Promise<T>): Effect.Effect<T> =>
  Effect.promise(use).pipe(
    Effect.catchCause((cause) =>
      Effect.sync(() => {
        console.warn('[@kestack/kabuki] the Query store failed', cause);
        return fallback;
      }),
    ),
  );

/**
 * A store in the browser's IndexedDB, in a database of its own, `name`. With
 * no IndexedDB, as on a server, it keeps nothing.
 */
const indexedDb = (name: string): QueryStore => {
  if (typeof indexedDB === 'undefined')
    return {
      load: Effect.succeed([]),
      save: () => Effect.void,
      clear: Effect.void,
    };
  let opened: Promise<IDBDatabase> | undefined;
  const open = () =>
    (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () =>
        void request.result.createObjectStore(STORE, { keyPath: 'key' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
  const ask = <T>(
    mode: IDBTransactionMode,
    use: (store: IDBObjectStore) => IDBRequest<T>,
  ) =>
    open().then(
      (db) =>
        new Promise<T>((resolve, reject) => {
          const request = use(db.transaction(STORE, mode).objectStore(STORE));
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        }),
    );
  return {
    load: quietly<ReadonlyArray<StoredAnswer>>([], () =>
      ask('readonly', (store) => store.getAll()),
    ),
    save: (answer) =>
      quietly(undefined, () =>
        ask('readwrite', (store) => store.put(answer)).then(() => undefined),
      ),
    clear: quietly(undefined, () => ask('readwrite', (store) => store.clear())),
  };
};

/**
 * Where the Query cache keeps answers: `QueryStore.memory()`, or
 * `QueryStore.indexedDb(name)` in the browser.
 */
export const QueryStore = { memory, indexedDb };
