export interface IDBIndexDefinition {
  readonly name: string;
  readonly keyPath: string | readonly [string, string];
}

export interface IDBUpgrade {
  readonly needed: (database: IDBDatabase) => boolean;
  readonly apply: (database: IDBDatabase, transaction: IDBTransaction) => void;
}

const ENTITY_INDEX: IDBIndexDefinition = { name: '_entity', keyPath: '_e' };

const refuseReserved = (indexes: readonly IDBIndexDefinition[]) => {
  if (indexes.some(({ name }) => name === ENTITY_INDEX.name))
    throw new Error('IndexedDB index slot name "_entity" is reserved');
};

const sameKeyPath = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);

const changedIndexes = (
  store: IDBObjectStore,
  storeName: string,
  indexes: readonly IDBIndexDefinition[],
): readonly IDBIndexDefinition[] => {
  if (!sameKeyPath(store.keyPath, ['pk', 'sk']))
    throw new Error(
      `IndexedDB Store "${storeName}" has an incompatible key path`,
    );
  const expected = [ENTITY_INDEX, ...indexes];
  const expectedNames = new Set(expected.map(({ name }) => name));
  for (const name of store.indexNames) {
    if (!expectedNames.has(name) && store.index(name).unique)
      throw new Error(
        `IndexedDB Store "${storeName}" has an undeclared unique index "${name}"`,
      );
  }
  return expected.filter((index) => {
    if (!store.indexNames.contains(index.name)) return true;
    const existing = store.index(index.name);
    return (
      existing.unique ||
      existing.multiEntry ||
      !sameKeyPath(existing.keyPath, index.keyPath)
    );
  });
};

const readStore = (database: IDBDatabase, storeName: string) =>
  database.transaction(storeName, 'readonly').objectStore(storeName);

const createIndexes = (
  store: IDBObjectStore,
  indexes: readonly IDBIndexDefinition[],
) => {
  for (const index of indexes) {
    if (store.indexNames.contains(index.name)) store.deleteIndex(index.name);
    store.createIndex(
      index.name,
      typeof index.keyPath === 'string' ? index.keyPath : [...index.keyPath],
    );
  }
};

const createStore = (
  database: IDBDatabase,
  storeName: string,
  indexes: readonly IDBIndexDefinition[],
) =>
  createIndexes(
    database.createObjectStore(storeName, { keyPath: ['pk', 'sk'] }),
    [ENTITY_INDEX, ...indexes],
  );

export const ensureStore = (
  storeName: string,
  indexes: readonly IDBIndexDefinition[],
): IDBUpgrade => ({
  needed: (database) => {
    refuseReserved(indexes);
    if (!database.objectStoreNames.contains(storeName)) return true;
    changedIndexes(readStore(database, storeName), storeName, indexes);
    return false;
  },
  apply: (database) => {
    if (!database.objectStoreNames.contains(storeName))
      createStore(database, storeName, indexes);
  },
});

export const reconcileStore = (
  storeName: string,
  indexes: readonly IDBIndexDefinition[],
): IDBUpgrade => ({
  needed: (database) => {
    refuseReserved(indexes);
    return (
      !database.objectStoreNames.contains(storeName) ||
      changedIndexes(readStore(database, storeName), storeName, indexes)
        .length > 0
    );
  },
  apply: (database, transaction) => {
    if (!database.objectStoreNames.contains(storeName))
      return createStore(database, storeName, indexes);
    const store = transaction.objectStore(storeName);
    createIndexes(store, changedIndexes(store, storeName, indexes));
  },
});
