import BetterSqlite3 from 'better-sqlite3';
import type { SQLiteDriver } from '../shared/database/index.js';
import { BetterSQLite3 } from '../drivers/better-sqlite3/index.js';
import {
  DurableObjectSQLite,
  type DurableObjectSQLiteStorage,
} from '../drivers/durable-object/index.js';
import { NodeSQLite } from '../drivers/node/index.js';

export const fakeDurableObjectStorage = (
  database = new BetterSqlite3(':memory:'),
): DurableObjectSQLiteStorage => ({
  sql: {
    exec: (sql, ...parameters) => {
      const statement = database.prepare(sql);
      if (statement.reader) {
        const rows = statement.all(...parameters) as Record<string, unknown>[];
        return { toArray: () => rows, rowsWritten: 0 };
      }
      const { changes } = statement.run(...parameters);
      return { toArray: () => [], rowsWritten: changes };
    },
  },
  transactionSync: (callback) => database.transaction(callback)(),
});

export const inMemoryDrivers: readonly (readonly [
  string,
  () => SQLiteDriver,
])[] = [
  ['node', () => NodeSQLite.database({ path: ':memory:' })],
  ['better-sqlite3', () => BetterSQLite3.database({ path: ':memory:' })],
  [
    'durable-object',
    () => DurableObjectSQLite.database({ storage: fakeDurableObjectStorage() }),
  ],
];
