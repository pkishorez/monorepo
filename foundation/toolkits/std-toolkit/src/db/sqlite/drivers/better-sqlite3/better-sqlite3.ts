import BetterSqlite3 from 'better-sqlite3';
import { Effect } from 'effect';
import {
  SQLiteChangesMismatch,
  type SQLiteDriver,
  type SQLiteRow,
} from '../../shared/database/index.js';

export type BetterSQLite3Config =
  | { readonly path: string; readonly database?: never }
  | { readonly database: BetterSqlite3.Database; readonly path?: never };

export type BetterSQLite3Driver = SQLiteDriver;

const openDatabase = (
  configuration: BetterSQLite3Config,
): BetterSQLite3Driver => {
  const owned = configuration.database === undefined;
  const database =
    configuration.database ?? new BetterSqlite3(configuration.path);
  return {
    run: (sql, parameters = []) =>
      Effect.try({
        try: () => ({
          changes: database.prepare(sql).run(...parameters).changes,
        }),
        catch: (cause) => cause,
      }),
    all: (sql, parameters = []) =>
      Effect.try({
        try: () => database.prepare(sql).all(...parameters) as SQLiteRow[],
        catch: (cause) => cause,
      }),
    transaction: (statements) =>
      Effect.try({
        try: () =>
          database.transaction(() => {
            for (const [index, statement] of statements.entries()) {
              const result = database
                .prepare(statement.sql)
                .run(...(statement.parameters ?? []));
              if (
                statement.expectedChanges !== undefined &&
                result.changes !== statement.expectedChanges
              )
                throw new SQLiteChangesMismatch(index);
            }
          })(),
        catch: (cause) => cause,
      }),
    ...(owned ? { close: () => database.close() } : {}),
  };
};

export const BetterSQLite3 = { database: openDatabase } as const;
