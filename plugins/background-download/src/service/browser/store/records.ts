import { type Download, PluginError } from '../../../contract/index.ts';

/** A download as the web keeps it: the public fields plus what the page needs to run it. */
export interface Entry extends Download {
  readonly headers: Record<string, string>;
  /** `background`: Background Fetch runs it. `foreground`: a page's fetch runs it. */
  readonly mode: 'background' | 'foreground';
  readonly createdAt: number;
}

const DATABASE = 'kestack-background-download';
const STORE = 'downloads';

const connections = new WeakMap<IDBFactory, Promise<IDBDatabase>>();

const connect = (factory: IDBFactory): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => {
        db.close();
        connections.delete(factory);
      };
      db.onversionchange = forget;
      db.onclose = () => connections.delete(factory);
      resolve(db);
    };
    request.onerror = () => {
      connections.delete(factory);
      reject(request.error ?? new Error('IndexedDB did not open.'));
    };
    request.onblocked = () => {
      connections.delete(factory);
      reject(new Error('IndexedDB is blocked by another tab.'));
    };
  });

const database = (): Promise<IDBDatabase> => {
  const factory = globalThis.indexedDB as IDBFactory | undefined;
  if (factory === undefined) {
    return Promise.reject(
      new PluginError('Unsupported', 'IndexedDB is not available here.'),
    );
  }
  let connection = connections.get(factory);
  if (connection === undefined) {
    connection = connect(factory);
    connections.set(factory, connection);
  }
  return connection;
};

/** Runs `use` in one transaction and resolves with what it returned, once the transaction commits. */
const transact = async <A>(
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore, done: (value: A) => void) => void,
): Promise<A> => {
  const db = await database();
  return new Promise<A>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    let result: A;
    use(transaction.objectStore(STORE), (value) => {
      result = value;
    });
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB failed.'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB aborted.'));
  });
};

export const readAll = (): Promise<Entry[]> =>
  transact<Entry[]>('readonly', (store, done) => {
    const request = store.getAll();
    request.onsuccess = () =>
      done(
        (request.result as Entry[]).sort((a, b) => a.createdAt - b.createdAt),
      );
  });

export const read = (id: string): Promise<Entry | undefined> =>
  transact<Entry | undefined>('readonly', (store, done) => {
    const request = store.get(id);
    request.onsuccess = () => done(request.result as Entry | undefined);
  });

/** Adds a new entry. `false` when the id is taken, even by another tab at the same moment. */
export const add = (entry: Entry): Promise<boolean> =>
  transact<boolean>('readwrite', (store, done) => {
    done(false);
    const request = store.getKey(entry.id);
    request.onsuccess = () => {
      if (request.result !== undefined) return;
      store.add(entry);
      done(true);
    };
  });

/**
 * Reads, changes and writes one entry in a single transaction, so the page and
 * the worker never overwrite each other. `change` returns `undefined` to leave
 * it as it is; a missing entry is never brought back.
 */
export const update = (
  id: string,
  change: (entry: Entry) => Entry | undefined,
): Promise<Entry | undefined> =>
  transact<Entry | undefined>('readwrite', (store, done) => {
    done(undefined);
    const request = store.get(id);
    request.onsuccess = () => {
      const entry = request.result as Entry | undefined;
      const next = entry === undefined ? undefined : change(entry);
      if (next !== undefined) {
        store.put(next);
        done(next);
      }
    };
  });

export const erase = (id: string): Promise<void> =>
  transact<void>('readwrite', (store) => {
    store.delete(id);
  });
