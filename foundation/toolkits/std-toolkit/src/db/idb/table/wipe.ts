import { Effect } from 'effect';
import type { WipeGuard } from '../../migrations/index.js';
import {
  conditionFailed,
  type ContractFailure,
} from '../../std-table/index.js';
import type { IDBConnection } from '../shared/database/index.js';
import { abortQuietly, withConnection } from './connection.js';
import { transactionPromise } from './transaction.js';
import { writeFailure } from './write.js';

const updatedOf = (store: IDBObjectStore, entity: string) =>
  new Promise<string | undefined>((resolve, reject) => {
    const cursor = store.openCursor();
    cursor.onerror = () => reject(cursor.error);
    cursor.onsuccess = () => {
      const current = cursor.result;
      if (current === null) return resolve(undefined);
      const row = current.value as { readonly _e: string; readonly _u: string };
      if (row._e === entity) return resolve(row._u);
      current.continue();
    };
  });

export const wipeStore = (
  database: IDBConnection,
  storeName: string,
  { entity, updated }: WipeGuard,
): Effect.Effect<void, ContractFailure> =>
  Effect.tryPromise({
    try: () =>
      withConnection(database, async (connection) => {
        const transaction = connection.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        if ((await updatedOf(store, entity)) !== updated) {
          abortQuietly(transaction);
          throw conditionFailed();
        }
        store.clear();
        await transactionPromise(transaction);
      }),
    catch: writeFailure,
  });
