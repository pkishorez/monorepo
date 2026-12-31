import { Effect } from 'effect';
import {
  openVersion,
  setUpTable,
  type Migrations,
  type SetupFailure,
} from '../migrations/index.js';
import {
  contractLayer,
  type StdTableMeta,
  type TableMode,
} from '../std-table/index.js';
import { databases, each, under } from './databases/index.js';
import { inOneTab } from './lock.js';
import {
  makeIDBDatabase,
  type IDBDatabaseConfig,
  type IDBConnection,
} from './shared/database/index.js';
import { storage } from './storage.js';
import { makeTableContract } from './table/index.js';

/** Where a table is kept. */
export interface IDBConfig {
  readonly database: IDBConnection;
  /** The object store's name, the same in setup and layer. */
  readonly tableName: string;
}

export interface IDBSetupConfig extends IDBConfig {
  /** Required: whether this table's data must survive every schema change. */
  readonly mode: TableMode;
}

interface TableSource<Name extends string> {
  readonly meta: Pick<
    StdTableMeta<Name>,
    'logicalName' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
  >;
}

/**
 * Prepares the table: makes its store when it is missing, moves an older
 * version up through the migrations, and reindexes.
 *
 * Run it as the page starts, before the table is used. Tabs take turns, and a
 * new index waits for other tabs to let go of the database. A persistent
 * table is never wiped, and a refusal changes nothing.
 */
const setup = (
  migrations: Migrations,
  config: IDBSetupConfig,
): Effect.Effect<void, SetupFailure> =>
  Effect.suspend(() => {
    const { table } = migrations;
    const { database, tableName } = config;
    return inOneTab(
      `std-toolkit:${database.name}:${tableName}`,
      storage({ database })
        .open({ ...table.meta, logicalName: tableName })
        .pipe(
          Effect.flatMap((physical) =>
            setUpTable(migrations, physical, config),
          ),
        ),
    );
  });

/**
 * Reads and writes a table that is set up.
 *
 * Nothing opens until it is used.
 */
const layer = <Name extends string>(
  table: TableSource<Name>,
  config: IDBConfig,
) =>
  contractLayer(
    table.meta.logicalName,
    openVersion(
      makeTableContract(config.database, table.meta, config.tableName),
      table.meta,
    ),
  );

export const IDB = {
  database: makeIDBDatabase,
  setup,
  layer,
  storage,
  databases,
  each,
  under,
} as const;

export type { IDBDatabaseConfig, IDBConnection };
