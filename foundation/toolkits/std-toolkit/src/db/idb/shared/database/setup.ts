import type { Effect } from 'effect';
import type { TableDefinition } from '../../../std-table/index.js';
import {
  ensureStore,
  reconcileStore,
  type IDBIndexDefinition,
  type IDBUpgrade,
} from './upgrade.js';

type TableSource = Pick<
  TableDefinition,
  'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

const tableIndexes = (table: TableSource): readonly IDBIndexDefinition[] => [
  ...Object.values(table.localSecondaryIndexes).map((index) => ({
    name: index.name,
    keyPath: ['pk', index.sk] as const,
  })),
  ...Object.values(table.globalSecondaryIndexes).map((index) => ({
    name: index.name,
    keyPath: [index.pk, index.sk] as const,
  })),
];

interface UpgradeableDatabase {
  readonly setup: (
    storeName: string,
    indexes: readonly IDBIndexDefinition[],
  ) => Effect.Effect<void, unknown>;
  readonly upgrade: (
    upgrades: readonly IDBUpgrade[],
  ) => Effect.Effect<void, unknown>;
}

export const reconcileIDBStore = (
  database: Pick<UpgradeableDatabase, 'setup'>,
  table: TableSource,
  storeName: string,
) => database.setup(storeName, tableIndexes(table));

export const ensureIDBStore = (
  database: Pick<UpgradeableDatabase, 'upgrade'>,
  table: TableSource,
  storeName: string,
  upgrades: readonly IDBUpgrade[],
) =>
  database.upgrade([ensureStore(storeName, tableIndexes(table)), ...upgrades]);

export const makeIDBSetup = (connection: {
  readonly open: () => Promise<IDBDatabase>;
  readonly upgrade: (
    version: number,
    onUpgrade: (database: IDBDatabase, transaction: IDBTransaction) => void,
  ) => Promise<IDBDatabase>;
}) => {
  let queue: Promise<void> = Promise.resolve();

  const upgradeUntil = (
    upgrades: readonly IDBUpgrade[],
    check: () => void,
  ): Promise<void> => {
    const run = queue.then(async () => {
      for (;;) {
        check();
        const database = await connection.open();
        check();
        const needed = upgrades.filter((upgrade) => upgrade.needed(database));
        if (needed.length === 0) return;
        const nextVersion = database.version + 1;
        database.close();
        await connection.upgrade(nextVersion, (next, transaction) => {
          for (const upgrade of needed) upgrade.apply(next, transaction);
        });
      }
    });
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    setup: (
      storeName: string,
      indexes: readonly IDBIndexDefinition[],
      check: () => void,
    ): Promise<void> =>
      upgradeUntil([reconcileStore(storeName, indexes)], check),
    upgrade: upgradeUntil,
  };
};
