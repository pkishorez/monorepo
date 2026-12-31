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
import type { SQLiteDriver } from './shared/database/index.js';
import { makeTableContract } from './shared/table/index.js';
import { openSQLiteTable } from './setup/index.js';

/** Where a table is kept. */
export interface SQLiteConfig {
  readonly database: SQLiteDriver;
  /** The physical table's name, the same in setup and layer. */
  readonly tableName: string;
}

export interface SQLiteSetupConfig extends SQLiteConfig {
  /** Required: whether this physical table's data must survive every schema change. */
  readonly mode: TableMode;
}

interface TableSource<Name extends string> {
  readonly meta: Pick<
    StdTableMeta<Name>,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
  >;
}

/**
 * Prepares the table: makes it when it is missing, moves an older version up
 * through the migrations, and reindexes.
 *
 * A persistent table is never wiped, and a refusal changes nothing; a
 * disposable one is made anew when its rows cannot take the change. Run it
 * before the table is used: as a process starts, or in a Durable Object's
 * constructor inside `ctx.blockConcurrencyWhile`. For D1, run `D1.setup` at
 * deploy instead.
 */
const setup = (
  migrations: Migrations,
  config: SQLiteSetupConfig,
): Effect.Effect<void, SetupFailure> =>
  Effect.suspend(() => {
    const { table } = migrations;
    return openSQLiteTable(config.database, table.meta, config.tableName).pipe(
      Effect.flatMap((physical) => setUpTable(migrations, physical, config)),
    );
  });

/**
 * Reads and writes a table that is set up.
 *
 * It never changes the schema, and nothing connects until it is used.
 */
const layer = <Name extends string>(
  table: TableSource<Name>,
  config: SQLiteConfig,
) =>
  contractLayer(
    table.meta.logicalName,
    openVersion(
      makeTableContract(config.database, table.meta, config.tableName),
      table.meta,
    ),
  );

export const SQLite = { setup, layer } as const;
