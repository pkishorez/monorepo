import { Effect } from 'effect';
import type { OperationFailure, StdTableContract } from '../std-table/index.js';
import { migrateIDB, migrateSQLite } from './2026-11-stored-contract/index.js';

type SQLiteValue = string | number | bigint | Uint8Array | null;

type Migration<Target> = (
  target: Target,
) => Effect.Effect<void, OperationFailure>;

type IDBMigration = (
  target: IDBMigrationTarget,
) => Effect.Effect<readonly IDBMigrationUpgrade[], OperationFailure>;

const sqlite: readonly Migration<SQLiteMigrationTarget>[] = [migrateSQLite];

const idb: readonly IDBMigration[] = [migrateIDB];

const runAll =
  <Target>(migrations: readonly Migration<Target>[]) =>
  (target: Target): Effect.Effect<void, OperationFailure> =>
    Effect.forEach(migrations, (migrate) => migrate(target), {
      discard: true,
    });

export const Migrations = {
  sqlite: runAll(sqlite),
  idb: (
    target: IDBMigrationTarget,
  ): Effect.Effect<readonly IDBMigrationUpgrade[], OperationFailure> =>
    Effect.forEach(idb, (migrate) => migrate(target)).pipe(
      Effect.map((upgrades) => upgrades.flat()),
    ),
} as const;

export interface SQLiteMigrationTarget {
  readonly database: {
    readonly run: (
      sql: string,
      parameters?: readonly SQLiteValue[],
    ) => Effect.Effect<unknown, unknown>;
    readonly all: (
      sql: string,
      parameters?: readonly SQLiteValue[],
    ) => Effect.Effect<readonly Readonly<Record<string, unknown>>[], unknown>;
  };
  readonly tableName: string;
  readonly contract: StdTableContract;
}
export interface IDBMigrationTarget {
  readonly storeName: string;
}
export interface IDBMigrationUpgrade {
  readonly needed: (database: IDBDatabase) => boolean;
  readonly apply: (database: IDBDatabase, transaction: IDBTransaction) => void;
}
