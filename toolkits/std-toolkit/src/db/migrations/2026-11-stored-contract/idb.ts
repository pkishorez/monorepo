import { Effect } from 'effect';
import { OperationFailure } from '../../std-table/index.js';
import { LEGACY_CONTRACT_STORE } from './legacy.js';

export interface LegacyIDBUpgrade {
  readonly needed: (database: IDBDatabase) => boolean;
  readonly apply: (database: IDBDatabase, transaction: IDBTransaction) => void;
}

export interface LegacyIDBTarget {
  readonly storeName: string;
}

const deleteContractStore: LegacyIDBUpgrade = {
  needed: (database) =>
    database.objectStoreNames.contains(LEGACY_CONTRACT_STORE),
  apply: (database) => {
    if (database.objectStoreNames.contains(LEGACY_CONTRACT_STORE))
      database.deleteObjectStore(LEGACY_CONTRACT_STORE);
  },
};

export const migrateIDB = (
  target: LegacyIDBTarget,
): Effect.Effect<readonly LegacyIDBUpgrade[], OperationFailure> =>
  target.storeName === LEGACY_CONTRACT_STORE
    ? Effect.fail(
        new OperationFailure({
          cause: new Error(
            `IndexedDB Store name "${LEGACY_CONTRACT_STORE}" is reserved for the stored contracts it once held`,
          ),
        }),
      )
    : Effect.succeed([deleteContractStore]);
