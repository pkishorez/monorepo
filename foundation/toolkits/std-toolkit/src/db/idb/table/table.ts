import { Effect, Schema } from 'effect';
import {
  checkFailed,
  conditionFailed,
  isInternalEntity,
  transactItemKey,
  type StdTableContract,
} from '../../std-table/index.js';
import type { IDBConnection } from '../shared/database/index.js';
import type { TableDefinition } from '../../std-table/index.js';
import { queryItems } from './query.js';
import { nativeFailure, requestPromise } from './request.js';
import { scanItems } from './scan.js';
import { transactionPromise } from './transaction.js';
import { abortQuietly, withConnection } from './connection.js';
import { storedConditionHolds, writeFailure } from './write.js';
import { toNativeKey, itemSchema } from './item-schema.js';

export const makeTableContract = (
  database: IDBConnection,
  table: Pick<
    TableDefinition,
    'localSecondaryIndexes' | 'globalSecondaryIndexes'
  >,
  storeName: string,
): StdTableContract => {
  const schema = itemSchema(table);
  const decodeItem = Schema.decodeSync(schema);
  const encodeItem = Schema.encodeSync(schema);
  const onConnection = <A>(run: (connection: IDBDatabase) => Promise<A>) =>
    withConnection(database, run);
  return {
    getItem: (key) =>
      Effect.tryPromise({
        try: () =>
          onConnection(async (connection) => {
            const request = connection
              .transaction(storeName)
              .objectStore(storeName)
              .get(toNativeKey(key));
            const result = (await requestPromise(request)) as
              | Record<string, unknown>
              | undefined;
            return result === undefined ? null : encodeItem(result);
          }),
        catch: nativeFailure,
      }),
    writeItem: (write) =>
      Effect.tryPromise({
        try: () =>
          onConnection(async (connection) => {
            const transaction = connection.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            if (
              !(await storedConditionHolds(store, write.item, write.condition))
            )
              throw conditionFailed();
            store.put(decodeItem(write.item));
            await transactionPromise(transaction);
          }),
        catch: writeFailure,
      }),
    transactWriteItems: (writes) =>
      Effect.tryPromise({
        try: () =>
          onConnection(async (connection) => {
            const transaction = connection.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            try {
              for (const [index, write] of writes.entries()) {
                if (
                  !(await storedConditionHolds(
                    store,
                    transactItemKey(write),
                    write.condition,
                  ))
                )
                  throw checkFailed(writes.length, index, write.condition);
                if (write.kind === 'put') store.put(decodeItem(write.item));
                if (write.kind === 'delete')
                  store.delete(toNativeKey(write.key));
              }
            } catch (cause) {
              abortQuietly(transaction);
              throw cause;
            }
            await transactionPromise(transaction);
          }),
        catch: writeFailure,
      }),
    hardDeleteItem: (key) =>
      Effect.tryPromise({
        try: () =>
          onConnection(async (connection) => {
            const transaction = connection.transaction(storeName, 'readwrite');
            transaction.objectStore(storeName).delete(toNativeKey(key));
            await transactionPromise(transaction);
          }),
        catch: nativeFailure,
      }),
    hardDeleteEntityItems: (entity) =>
      Effect.tryPromise({
        try: () =>
          onConnection(async (connection) => {
            const transaction = connection.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const cursor = store
              .index('_entity')
              .openKeyCursor(IDBKeyRange.only(entity));
            let removed = 0;
            await new Promise<void>((resolve, reject) => {
              cursor.onerror = () => reject(cursor.error);
              cursor.onsuccess = () => {
                const current = cursor.result;
                if (current === null) return resolve();
                store.delete(current.primaryKey);
                removed++;
                current.continue();
              };
            });
            await transactionPromise(transaction);
            return removed;
          }),
        catch: nativeFailure,
      }),
    hardDeleteAllItems: () =>
      Effect.tryPromise({
        try: () =>
          onConnection(async (connection) => {
            const transaction = connection.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const cursor = store.index('_entity').openKeyCursor();
            let removed = 0;
            await new Promise<void>((resolve, reject) => {
              cursor.onerror = () => reject(cursor.error);
              cursor.onsuccess = () => {
                const current = cursor.result;
                if (current === null) return resolve();
                if (!isInternalEntity(String(current.key))) {
                  store.delete(current.primaryKey);
                  removed++;
                }
                current.continue();
              };
            });
            await transactionPromise(transaction);
            return removed;
          }),
        catch: nativeFailure,
      }),
    queryItems: (query) =>
      Effect.tryPromise({
        try: () =>
          onConnection((connection) =>
            queryItems(connection, table, storeName, query, database.compare),
          ),
        catch: nativeFailure,
      }),
    scanItems: (request) =>
      Effect.tryPromise({
        try: () =>
          onConnection((connection) =>
            scanItems(connection, table, storeName, request),
          ),
        catch: nativeFailure,
      }),
  };
};
