import { Effect } from 'effect';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';

let current: SQLitePool = testOrigin().open().pool;

export const pool = () => current;

export const freshPool = () => {
  current = testOrigin().open().pool;
  return current;
};

export const files = async () =>
  [...(await Effect.runPromise(current.files))].sort();

export const make = (file: string) =>
  Effect.runPromise(current.driver(file).run('CREATE TABLE kept (x)'));

export const keepRows = (
  file: string,
  rows: ReadonlyArray<{ readonly _e: string; readonly _d: boolean }>,
) =>
  Effect.runPromise(
    current.driver(file).transaction([
      { sql: 'CREATE TABLE kept (_e TEXT, _d INTEGER)' },
      ...rows.map((row) => ({
        sql: 'INSERT INTO kept VALUES (?, ?)',
        parameters: [row._e, row._d ? 1 : 0],
      })),
    ]),
  );

export const countOf = async (file: string, table: string, entity: string) => {
  const [row] = await Effect.runPromise(
    current
      .driver(file)
      .all(`SELECT count(*) AS n FROM "${table}" WHERE _e = ?`, [entity]),
  );
  return Number(row?.n ?? 0);
};
