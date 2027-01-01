import { Effect, Exit, Schema } from 'effect';
import { literal } from 'alchemy/Output';
import type * as Cloudflare from '@alchemy.run/cloudflare';
import type { D1Database } from '@cloudflare/workers-types';
import { Miniflare } from 'miniflare';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Migrations } from '../../db/migrations/index.js';
import { StdTable } from '../../db/std-table/table/index.js';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';

interface Declared {
  readonly id: string;
  readonly input: Record<string, unknown>;
  readonly run: (input: object) => Effect.Effect<unknown, unknown>;
}

const d1 = vi.hoisted(() => ({ raw: undefined as unknown }));

vi.mock('alchemy', async (importOriginal) => {
  const { Effect } = await import('effect');
  return {
    ...(await importOriginal<object>()),
    Action: (_: string, run: unknown) => (id: string, input: unknown) =>
      Effect.succeed({ id, input, run }),
  };
});
vi.mock('@alchemy.run/cloudflare', async () => {
  const { Effect, Layer } = await import('effect');
  return {
    D1: {
      QueryDatabase: () =>
        Effect.sync(() => ({ raw: Effect.sync(() => d1.raw) })),
      QueryDatabaseLocal: Layer.empty,
    },
  };
});
import { D1 } from '../d1/index.js';

let miniflare: Miniflare;
let binding: D1Database;

beforeAll(async () => {
  miniflare = new Miniflare({
    workers: [
      {
        config: {
          name: 'd1-deploy-tests',
          compatibilityDate: '2026-07-30',
          manifest: {
            mainModule: 'index.mjs',
            modules: {
              'index.mjs': { type: 'esm', contents: 'export default {}' },
            },
          },
          env: { DB: { type: 'd1', id: 'DB' } },
        },
      },
    ],
  });
  binding = await miniflare.getD1Database('DB');
  d1.raw = binding;
}, 30_000);

afterAll(async () => {
  await miniflare?.dispose();
});

const database = {
  databaseId: literal('db-1'),
} as unknown as Cloudflare.D1.Database;

const tasks = (title: Schema.Codec<string, string> = Schema.String) => {
  const table = StdTable.define('tasks')
    .primary('pk', 'sk')
    .lsi('LSI2', 'LSI2SK')
    .lsi('LSI1', 'LSI1SK')
    .build();
  return StdTable.make(table, {
    tasks: table
      .entity(EntityESchema.make('Task', 'taskId', { title }).build())
      .primary()
      .build(),
  });
};

const second = () => {
  const table = StdTable.define('tasks', 'v2')
    .primary('pk', 'sk')
    .lsi('LSI2', 'LSI2SK')
    .lsi('LSI1', 'LSI1SK')
    .build();
  return StdTable.make(table, {
    todos: table
      .entity(EntityESchema.make('Todo', 'id', { text: Schema.String }).build())
      .primary()
      .build(),
  });
};

const declare = (
  migrations: Migrations,
  options: Partial<Parameters<typeof D1.setup>[2]> = {},
) =>
  Effect.runPromise(
    D1.setup('Tasks', migrations, {
      database,
      tableName: 'tasks',
      mode: 'persistent',
      ...options,
    }) as unknown as Effect.Effect<Declared>,
  );

const deploy = async (
  migrations: Migrations,
  options?: Parameters<typeof declare>[1],
) => {
  const { input, run } = await declare(migrations, options);
  return Effect.runPromise(Effect.exit(run({ ...input, databaseId: 'db-1' })));
};

const rows = async (table: string, entity: string) =>
  (
    await binding
      .prepare(`SELECT * FROM "${table}" WHERE _e = ?`)
      .bind(entity)
      .all()
  ).results;

it('declares the setup under the id it is given', async () => {
  const { id, input } = await declare(Migrations.make(tasks()));
  expect(id).toBe('TasksSetup');
  expect(input).toMatchObject({
    databaseId: database.databaseId,
    tableName: 'tasks',
    mode: 'persistent',
    versions: [{ version: 1, localIndexOrder: ['LSI2', 'LSI1'] }],
  });
});

it('makes the table, then refuses a breaking change with nothing changed', async () => {
  const options = { tableName: 'refused' };
  expect(Exit.isSuccess(await deploy(Migrations.make(tasks()), options))).toBe(
    true,
  );
  const before = await rows('refused', '__snapshot');
  expect(before).toHaveLength(1);

  const exit = await deploy(
    Migrations.make(tasks(Schema.String.check(Schema.isMaxLength(3)))),
    options,
  );
  expect(String(Exit.isFailure(exit) && exit.cause)).toMatch(/SetupRefused/);
  expect(await rows('refused', '__snapshot')).toEqual(before);
});

it('goes on when the local D1 restarts while it prepares the table', async () => {
  let drops = 1;
  d1.raw = {
    prepare: (sql: string) => binding.prepare(sql),
    batch: (statements: Parameters<D1Database['batch']>[0]) =>
      drops-- > 0
        ? Promise.reject(
            Object.assign(new Error('Network connection lost.'), {
              _tag: 'LocalD1QueryError',
            }),
          )
        : binding.batch(statements),
  };
  const exit = await deploy(Migrations.make(tasks()), { tableName: 'dropped' });
  d1.raw = binding;
  expect(Exit.isSuccess(exit)).toBe(true);
  expect(await rows('dropped', '__snapshot')).toHaveLength(1);
});

it('moves the rows of an older version in D1, and names each one it can start from', async () => {
  const options = { tableName: 'moved' };
  const first = tasks();
  await deploy(Migrations.make(first), options);
  const { SQLite } = await import('../../db/sqlite/index.js');
  const { D1SQLite } = await import('../../db/sqlite/drivers/d1/index.js');
  const config = {
    ...options,
    database: D1SQLite.database({ database: binding }),
  };
  await Effect.runPromise(
    Effect.forEach(
      Array.from({ length: 60 }, (_, at) => at),
      (at) =>
        first.entities.tasks.insert({ taskId: `t${at}`, title: `Task ${at}` }),
    ).pipe(Effect.provide(SQLite.layer(first, config))),
  );

  const App = second();
  const migrations = Migrations.make(App, {
    v1: async () => ({
      default: Migrations.step(first, App, {
        tasks: ({ value }) => ({
          todos: { id: value.taskId, text: value.title },
        }),
      }),
    }),
  });
  const { input } = await declare(migrations, options);
  expect(input.versions).toMatchObject([{ version: 1 }, { version: 2 }]);
  expect(Exit.isSuccess(await deploy(migrations, options))).toBe(true);
  expect(await rows('moved', '__v2#Todo')).toHaveLength(60);
  const found = await Effect.runPromise(
    App.entities.todos
      .get({ id: 't59' })
      .pipe(Effect.provide(SQLite.layer(App, config))),
  );
  expect(found?.value.text).toBe('Task 59');
}, 30_000);
