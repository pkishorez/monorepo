import { Effect } from 'effect';
import {
  assertEntitiesComplete,
  contractLayer,
  prepareTable,
  type StorageTable,
  type SetupRefused,
  type OperationFailure,
  type BackfillChoice,
  type TableMode,
} from '../std-table/index.js';
import { storage } from './storage.js';
import {
  makeIDBDatabase,
  type IDBDatabaseConfig,
  type IDBConnection,
} from './shared/database/index.js';
import { databases, each, under } from './databases/index.js';
import { makeTableContract } from './table/index.js';

export interface IDBConfig {
  readonly database: IDBConnection;
  readonly storeName?: string;
  /** Required: whether this store's data must survive every schema change. */
  readonly mode: TableMode;
  /**
   * What a disposable store does with a change that needs a backfill: rewrite
   * the stored rows' index keys (`reindex`, the default) or throw them away
   * (`wipe`).
   *
   * A persistent store always reindexes.
   */
  readonly onBackfill?: BackfillChoice;
}

/** What `IDB.bind` needs of a StdTable: its metadata (topology and entities). */
export type IDBTableSource<Name extends string> = StorageTable<Name>;

export interface IDBBinding<Name extends string> {
  readonly storeName: string;
  /** Prepares the store the first time the table opens the connection. */
  readonly layer: ReturnType<typeof contractLayer<Name>>;
  /**
   * Prepares the store now instead of when it is first opened.
   *
   * For a page that chooses the moment, since an IndexedDB upgrade waits for
   * other tabs, or that handles a persistent store's `SetupRefused` itself.
   */
  readonly setup: Effect.Effect<void, OperationFailure | SetupRefused>;
}

/**
 * Binds a StdTable to one IndexedDB store.
 *
 * The store is prepared the first time the table opens the database.
 */
const bind = <Name extends string>(
  table: IDBTableSource<Name>,
  config: IDBConfig,
): IDBBinding<Name> => {
  const meta = table.meta;
  const storeName = config.storeName ?? meta.logicalName;
  const { database } = config;
  const preparing = Effect.suspend(() => {
    assertEntitiesComplete(table);
    return Effect.flatMap(
      storage({ database }).open({ ...meta, logicalName: storeName }),
      (physical) => prepareTable(table, config, physical, storeName),
    );
  });
  let prepared: Promise<void> | undefined;
  const prepare = () =>
    (prepared ??= Effect.runPromise(preparing.pipe(Effect.orDie)).catch(
      (cause) => {
        prepared = undefined;
        throw cause;
      },
    ));
  const connection: IDBConnection = {
    ...database,
    open: async () => {
      await prepare();
      return database.open();
    },
    existing: async () => {
      await prepare();
      return database.existing();
    },
  };
  return {
    storeName,
    layer: contractLayer(
      meta.logicalName,
      makeTableContract(connection, meta, storeName),
    ),
    setup: preparing,
  };
};

export const IDB = {
  storage,
  bind,
  database: makeIDBDatabase,
  databases,
  each,
  under,
} as const;

export type { IDBDatabaseConfig, IDBConnection };
