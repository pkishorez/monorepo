import { Effect, Layer, Schema } from 'effect';
import { testOrigin } from '@kestack/std-toolkit/db/sqlite/opfs/testing';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import { Replica } from '@kestack/replica-toolkit';
import { ReplicaOpfs } from '@kestack/replica-toolkit/opfs';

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

const Kept = Replica.collection('books', {
  group: Replica.root().child('computer'),
  schema: Schema.Struct({ id: Schema.String }),
  id: 'id',
});

export const keepRows = (
  account: string,
  computer: string,
  ids: ReadonlyArray<string>,
) =>
  Effect.runPromise(
    Kept.effect
      .upsert(
        { computer },
        ids.map((id) => ({ id })),
      )
      .pipe(
        Effect.provide(
          Kept.layer.pipe(
            Layer.provide(
              ReplicaOpfs.layer({ prefix: account, pool: current }),
            ),
          ),
        ),
      ),
  );

export const keptIn = async (account: string, path: string) => {
  const driver = current.driver(`replica/${account}`);
  const tables = await Effect.runPromise(
    driver
      .all('SELECT id FROM replica_tables WHERE path LIKE ?', [`${path}/@%`])
      .pipe(Effect.orElseSucceed(() => [])),
  );
  const rows = await Promise.all(
    tables.map(({ id }) =>
      Effect.runPromise(driver.all(`SELECT value FROM "r${Number(id)}"`)),
    ),
  );
  return rows.flat().map(({ value }) => String(value));
};
