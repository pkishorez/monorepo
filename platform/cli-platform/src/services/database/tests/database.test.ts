import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { emptyPlace } from '../../../tests/fixtures/place.ts';
import { folderLayer } from '../../folder/real/index.ts';
import { Database } from '../contract/index.ts';
import { databaseLayer } from '../real/index.ts';

const using = <A, E>(
  root: string,
  use: (database: Database['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Database, use).pipe(
      Effect.provide(databaseLayer.pipe(Layer.provide(folderLayer(root)))),
    ),
  );

it('keeps what was written after it is closed', async () => {
  const root = emptyPlace();
  const rows = await using(root, ({ open }) =>
    Effect.gen(function* () {
      yield* Effect.scoped(
        Effect.flatMap(open('connect.db'), (driver) =>
          Effect.andThen(
            driver.run('CREATE TABLE todos (id TEXT)'),
            driver.run('INSERT INTO todos VALUES (?)', ['one']),
          ),
        ),
      );
      return yield* Effect.scoped(
        Effect.flatMap(open('connect.db'), (driver) =>
          driver.all('SELECT id FROM todos'),
        ),
      );
    }),
  );
  expect(rows).toEqual([{ id: 'one' }]);
  expect(existsSync(join(root, 'connect.db'))).toBe(true);
});

it('says why when the file is not a database', async () => {
  const root = emptyPlace();
  writeFileSync(join(root, 'connect.db'), 'not a database, '.repeat(100));
  const error = await using(root, ({ open }) =>
    Effect.scoped(Effect.flip(open('connect.db'))),
  );
  expect(error.message).toContain('Could not open connect.db');
});
