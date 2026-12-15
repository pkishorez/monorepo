import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Effect, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { makeSqliteProjectStore } from '../real/project-store.js';
import { projectTable, tableName } from '../real/stored-entries.js';

const earlier = StdTable.define('project-registry')
  .primary('pk', 'sk')
  .gsi('tool', 'toolPk', 'toolSk')
  .build();
const earlierTable = StdTable.make(earlier, {
  entries: earlier
    .entity(
      EntityESchema.make('ProjectEntry', 'id', {
        tool: Schema.Literals(['monoverse', 'laymos']),
        path: Schema.String,
        label: Schema.NullOr(Schema.String),
        addedAt: Schema.Finite,
      }).build(),
    )
    .primary()
    .index('tool', 'byTool', { pk: ['tool'] })
    .build(),
});

let folder: string;
beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), 'monoverse-projects-')));
  await mkdir(join(folder, 'alpha'));
  await mkdir(join(folder, 'beta'));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

describe('the Project store', () => {
  test('adds, lists newest first, and removes Projects', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const store = yield* makeSqliteProjectStore({
            path: ':memory:',
          });
          const alpha = yield* store.add(join(folder, 'alpha'));
          yield* Effect.sleep('2 millis');
          const beta = yield* store.add(join(folder, 'beta'));
          expect(alpha).toEqual({
            id: alpha.id,
            path: join(folder, 'alpha'),
            name: 'alpha',
            addedAt: alpha.addedAt,
          });
          expect((yield* store.list()).map((e) => e.name)).toEqual([
            'beta',
            'alpha',
          ]);
          expect(yield* store.add(join(folder, 'alpha'))).toEqual(alpha);
          expect(yield* store.list()).toHaveLength(2);

          expect(yield* store.remove(beta.id)).toBe(true);
          expect(yield* store.remove(beta.id)).toBe(false);
          expect((yield* store.list()).map((e) => e.name)).toEqual(['alpha']);
        }),
      ),
    ));

  test('opens a database from before version 2, with the Projects of the retired Laymos Tool, each folder once', async () => {
    const database = makeNodeSQLite({ path: ':memory:' });
    const row = (
      id: string,
      tool: 'monoverse' | 'laymos',
      path: string,
      addedAt: number,
    ) =>
      earlierTable.entities.entries.insert({
        id,
        tool,
        path,
        label: tool === 'laymos' ? 'My label' : null,
        addedAt,
      });
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const bound = SQLite.bind(earlierTable, {
            database,
            tableName,
            mode: 'persistent',
          });
          yield* bound.setup;
          yield* Effect.all([
            row('laymos-only', 'laymos', '/tmp/only', 2),
            row('laymos-both', 'laymos', '/tmp/both', 1),
            row('monoverse-both', 'monoverse', '/tmp/both', 3),
          ]).pipe(Effect.provide(bound.layer));

          const store = yield* makeSqliteProjectStore({
            path: ':memory:',
            driver: database,
          });
          expect(yield* store.list()).toEqual([
            {
              id: 'monoverse-both',
              path: '/tmp/both',
              name: 'both',
              addedAt: 3,
            },
            {
              id: 'laymos-only',
              path: '/tmp/only',
              name: 'only',
              addedAt: 2,
            },
          ]);

          expect(yield* store.remove('monoverse-both')).toBe(true);
          expect((yield* store.list()).map(({ id }) => id)).toEqual([
            'laymos-only',
          ]);
        }),
      ),
    );
  });

  test('is safe to ship', () =>
    expectTableShippable(projectTable, './table.snapshot.json'));
});
