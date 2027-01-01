type Store = 'notes' | 'samples' | 'transcripts' | 'models';

const STORES: ReadonlyArray<Store> = [
  'notes',
  'samples',
  'transcripts',
  'models',
];

let opening: Promise<IDBDatabase> | undefined;

const database = () => {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('kestack-voice', 1);
    request.onupgradeneeded = () => {
      for (const store of STORES) request.result.createObjectStore(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = undefined;
      reject(request.error ?? new Error('This device keeps no recordings.'));
    };
  });
  return opening;
};

export const transaction = async <T>(
  name: Store,
  action: (store: IDBObjectStore) => IDBRequest<T>,
  mode: IDBTransactionMode = 'readonly',
): Promise<T> => {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(name, mode);
    const request = action(tx.objectStore(name));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? new Error('Nothing was saved.'));
  });
};
