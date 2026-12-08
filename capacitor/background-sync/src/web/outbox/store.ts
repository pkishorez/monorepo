import { WEB_NAME } from '../../plugin/index.ts';
import type { Stored } from './policy.ts';

/**
 * The IndexedDB store both the page and the service worker read and write:
 * database `kestack-background-sync`, object store `jobs`, keyed by job id.
 */
export interface Store {
  /** Adds a new job; resolves false when the id is already taken. */
  readonly add: (job: Stored) => Promise<boolean>;
  readonly get: (id: string) => Promise<Stored | null>;
  /** Every job, oldest first. */
  readonly all: () => Promise<ReadonlyArray<Stored>>;
  /**
   * Reads and writes one job in a single transaction. `change` returns the
   * new job, or null to leave it. Resolves the written job, or null when the
   * job is gone or unchanged.
   */
  readonly update: (
    id: string,
    change: (job: Stored) => Stored | null,
  ) => Promise<Stored | null>;
  readonly remove: (id: string) => Promise<void>;
}

const STORE = 'jobs';

const done = <A>(request: IDBRequest<A>): Promise<A> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const finished = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });

const connect = (factory: IDBFactory): Promise<IDBDatabase> => {
  const request = factory.open(WEB_NAME, 1);
  request.onupgradeneeded = () => {
    if (!request.result.objectStoreNames.contains(STORE)) {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    }
  };
  return done(request);
};

const byAge = (a: Stored, b: Stored) =>
  a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export const openStore = (factory: IDBFactory): Store => {
  let db: Promise<IDBDatabase> | undefined;
  const database = () => {
    db ??= connect(factory).then((value) => {
      // Another context upgrading the database closes this one; reopen next time.
      value.onversionchange = () => {
        value.close();
        db = undefined;
      };
      return value;
    });
    return db;
  };
  const transaction = async (mode: IDBTransactionMode) =>
    (await database()).transaction(STORE, mode);

  return {
    add: async (job) => {
      const tx = await transaction('readwrite');
      const request = tx.objectStore(STORE).add(job);
      return new Promise((resolve, reject) => {
        // A taken key fails the request: report it, and keep it from surfacing as an uncaught error.
        request.onerror = (event) => {
          if (request.error?.name !== 'ConstraintError') return;
          event.preventDefault();
          resolve(false);
        };
        tx.oncomplete = () => resolve(true);
        tx.onabort = () =>
          reject(tx.error ?? request.error ?? new Error('Transaction aborted'));
      });
    },
    get: async (id) => {
      const tx = await transaction('readonly');
      const job = await done<Stored | undefined>(tx.objectStore(STORE).get(id));
      return job ?? null;
    },
    all: async () => {
      const tx = await transaction('readonly');
      const jobs = await done<Stored[]>(tx.objectStore(STORE).getAll());
      return jobs.sort(byAge);
    },
    update: async (id, change) => {
      const tx = await transaction('readwrite');
      const store = tx.objectStore(STORE);
      let written: Stored | null = null;
      const read = store.get(id);
      read.onsuccess = () => {
        const current = read.result as Stored | undefined;
        if (current === undefined) return;
        const next = change(current);
        if (next === null) return;
        store.put(next);
        written = next;
      };
      await finished(tx);
      return written;
    },
    remove: async (id) => {
      const tx = await transaction('readwrite');
      tx.objectStore(STORE).delete(id);
      await finished(tx);
    },
  };
};
