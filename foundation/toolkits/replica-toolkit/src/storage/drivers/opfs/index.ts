import { Effect } from 'effect';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import type {
  StorageDriver,
  StoredRow,
  StoredTable,
} from '../../../contract/index.js';
import { failed } from './failed.js';
import { createIndex, META, rowsOf, SETUP, TABLES, whereOf } from './sql.js';

type Driver = ReturnType<SQLitePool['driver']>;

type Statement = Parameters<Driver['transaction']>[0][number];

const encode = (value: unknown) => JSON.stringify(value ?? null);

const decode = (text: unknown): unknown =>
  typeof text === 'string' ? JSON.parse(text) : undefined;

const stored = (row: Record<string, unknown>): StoredRow => ({
  id: String(row['id']),
  value: decode(row['value']),
});

export const opfsDriver = (
  prefix: string,
  scope: string,
  pool: SQLitePool,
): StorageDriver => {
  const driver = pool.driver(scope);
  let ready = false;

  const setup = Effect.suspend(() =>
    ready
      ? Effect.void
      : Effect.tap(driver.transaction(SETUP.map((sql) => ({ sql }))), () =>
          Effect.sync(() => {
            ready = true;
          }),
        ),
  );

  const idOf = (path: string) =>
    Effect.map(
      driver.all(`SELECT id FROM ${TABLES} WHERE path = ?`, [path]),
      (rows) => (rows[0] === undefined ? undefined : Number(rows[0]['id'])),
    );

  return {
    engine: 'opfs',
    prefix,
    open: (spec) =>
      Effect.gen(function* () {
        yield* setup;
        yield* driver.run(`INSERT OR IGNORE INTO ${TABLES} (path) VALUES (?)`, [
          spec.path,
        ]);
        const id = yield* idOf(spec.path);
        if (id === undefined)
          return yield* Effect.fail(`no table was made for ${spec.path}`);
        const rows = rowsOf(id);
        yield* driver.transaction([
          {
            sql: `CREATE TABLE IF NOT EXISTS ${rows} (id TEXT PRIMARY KEY, value TEXT NOT NULL)`,
          },
          ...spec.indexes.map((fields) => ({ sql: createIndex(id, fields) })),
        ]);
        const table: StoredTable = {
          read: (filter) => {
            const where = filter === undefined ? undefined : whereOf(filter);
            return driver
              .all(
                `SELECT id, value FROM ${rows}${where === undefined ? '' : ` WHERE ${where.sql}`}`,
                where?.parameters ?? [],
              )
              .pipe(
                Effect.map((found) => found.map(stored)),
                Effect.mapError(failed(`read ${spec.path}`)),
              );
          },
          get: (row) =>
            driver
              .all(`SELECT id, value FROM ${rows} WHERE id = ?`, [row])
              .pipe(
                Effect.map((found) =>
                  found[0] === undefined ? undefined : stored(found[0]),
                ),
                Effect.mapError(failed(`get ${row} of ${spec.path}`)),
              ),
          meta: (key) =>
            driver
              .all(`SELECT value FROM ${META} WHERE tid = ? AND key = ?`, [
                id,
                key,
              ])
              .pipe(
                Effect.map((found) => decode(found[0]?.['value'])),
                Effect.mapError(failed(`read ${key} of ${spec.path}`)),
              ),
          write: (change) => {
            const statements: Array<Statement> = [
              ...change.put.map((row) => ({
                sql: `INSERT INTO ${rows} (id, value) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET value = excluded.value`,
                parameters: [row.id, encode(row.value)],
              })),
              ...change.remove.map((row) => ({
                sql: `DELETE FROM ${rows} WHERE id = ?`,
                parameters: [row],
              })),
              ...Object.entries(change.meta).map(([key, value]) =>
                value === undefined
                  ? {
                      sql: `DELETE FROM ${META} WHERE tid = ? AND key = ?`,
                      parameters: [id, key],
                    }
                  : {
                      sql: `INSERT INTO ${META} (tid, key, value) VALUES (?, ?, ?) ON CONFLICT (tid, key) DO UPDATE SET value = excluded.value`,
                      parameters: [id, key, encode(value)],
                    },
              ),
            ];
            return driver
              .transaction(statements)
              .pipe(Effect.mapError(failed(`write ${spec.path}`)));
          },
        };
        return table;
      }).pipe(Effect.mapError(failed(`open ${spec.path}`))),
    list: Effect.gen(function* () {
      yield* setup;
      const found = yield* driver.all(`SELECT path FROM ${TABLES}`);
      return found.map((row) => String(row['path']));
    }).pipe(Effect.mapError(failed('list its tables'))),
    drop: (path) =>
      Effect.gen(function* () {
        yield* setup;
        const id = yield* idOf(path);
        if (id === undefined) return;
        yield* driver.transaction([
          { sql: `DROP TABLE IF EXISTS ${rowsOf(id)}` },
          { sql: `DELETE FROM ${META} WHERE tid = ?`, parameters: [id] },
          { sql: `DELETE FROM ${TABLES} WHERE id = ?`, parameters: [id] },
        ]);
      }).pipe(Effect.mapError(failed(`delete ${path}`))),
  };
};
