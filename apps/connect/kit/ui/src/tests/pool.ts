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
