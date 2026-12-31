import { Migrations } from '../../migrations/index.js';
import { Effect, Exit, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../../std-table/table/index.js';
import type { SQLiteDriver } from '../shared/database/index.js';
import {
  SetupRefused,
  type TableMode,
} from '../../std-table/shared/table-snapshot/index.js';
import { NodeSQLite } from '../drivers/node/index.js';
import { SQLite } from '../index.js';
import { inMemoryDrivers } from './drivers.js';

const TaskV1 = EntityESchema.make('Task', 'taskId', {
  title: Schema.String,
}).build();
const TaskEdited = EntityESchema.make('Task', 'taskId', {
  title: Schema.String.check(Schema.isMaxLength(3)),
}).build();

const tasks = (schema = TaskV1, indexed = false) => {
  const table = StdTable.define('tasks')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const task = table.entity(schema).primary();
  return StdTable.make(table, {
    tasks: (indexed
      ? task.index('GSI1', 'byTitle', { pk: ['title'] })
      : task
    ).build(),
  });
};

type Tasks = ReturnType<typeof tasks>;

const indexedDefinition = () =>
  StdTable.define('tasks')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();

const indexedTasks = () => {
  const table = indexedDefinition();
  return StdTable.make(table, {
    tasks: table
      .entity(TaskV1)
      .primary()
      .index('GSI1', 'byTitle', { pk: ['title'], sk: ['taskId'] })
      .build(),
  });
};

const upperCaseTasks = () => {
  const table = indexedDefinition();
  const schema = EntityESchema.make('Task', 'taskId', { title: Schema.String })
    .evolve('v2', { title: Schema.String }, (previous) => ({
      ...previous,
      title: previous.title.toUpperCase(),
    }))
    .build();
  return StdTable.make(table, {
    tasks: table
      .entity(schema)
      .primary()
      .index('GSI1', 'byTitle', { pk: ['title'], sk: ['taskId'] })
      .build(),
  });
};

const setup = (
  database: SQLiteDriver,
  table: Parameters<typeof Migrations.make<'tasks'>>[0],
  mode: TableMode,
) =>
  Effect.runPromise(
    Effect.exit(
      SQLite.setup(Migrations.make(table), {
        database,
        tableName: 'tasks',
        mode,
      }),
    ),
  );

const layer = (
  database: SQLiteDriver,
  table: Parameters<typeof Migrations.make<'tasks'>>[0],
) => SQLite.layer(table, { database, tableName: 'tasks' });

const insertTask = (
  database: SQLiteDriver,
  table: Tasks | ReturnType<typeof indexedTasks>,
  taskId = 't1',
) =>
  Effect.runPromise(
    table.entities.tasks
      .insert({ taskId, title: 'Write' })
      .pipe(Effect.provide(layer(database, table))),
  );

const titled = (
  database: SQLiteDriver,
  table: ReturnType<typeof indexedTasks> | ReturnType<typeof upperCaseTasks>,
  title: string,
) =>
  Effect.runPromise(
    (table as ReturnType<typeof indexedTasks>).entities.tasks
      .query('byTitle', { pk: { title }, '>': { taskId: '' } })
      .pipe(
        Effect.map(({ items }) => items.map(({ value }) => value.taskId)),
        Effect.provide(layer(database, table)),
      ),
  );

const query = (database: SQLiteDriver, sql: string) =>
  Effect.runPromise(database.all(sql));

const rowCount = async (database: SQLiteDriver) =>
  Number(
    (
      await query(
        database,
        "SELECT count(*) AS n FROM tasks WHERE substr(_e, 1, 2) <> '__'",
      )
    )[0]?.n,
  );

const everything = async (database: SQLiteDriver) => ({
  schema: await query(
    database,
    'SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY name',
  ),
  rows: await query(database, 'SELECT * FROM tasks ORDER BY pk, sk'),
});

const snapshotItems = (database: SQLiteDriver) =>
  query(
    database,
    "SELECT _e, sk, _u FROM tasks WHERE substr(_e, 1, 2) = '__' ORDER BY pk, sk",
  );

const failureOf = (exit: Exit.Exit<void, unknown>) =>
  Exit.isFailure(exit)
    ? exit.cause.reasons.find((reason) => reason._tag === 'Fail')?.error
    : undefined;

const refusal = (exit: Exit.Exit<void, unknown>) =>
  failureOf(exit) as SetupRefused | undefined;

const makeDriver = () => NodeSQLite.database({ path: ':memory:' });

describe('SQLite setup', () => {
  describe('a persistent table', () => {
    it('records its first snapshot as internal entities', async () => {
      const database = makeDriver();
      expect(Exit.isSuccess(await setup(database, tasks(), 'persistent'))).toBe(
        true,
      );

      const items = await snapshotItems(database);
      expect(items.filter(({ _e }) => _e === '__snapshot')).toHaveLength(1);
      expect(items.map(({ _e }) => _e)).toEqual(
        expect.arrayContaining(['__snapshot', '__snapshot_version']),
      );
      const listed = await query(database, 'PRAGMA index_list("tasks")');
      expect(listed.map(({ name }) => name)).toContain('idx_tasks_GSI1');
    });

    it('writes nothing when nothing changed', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before);
      const recorded = await everything(database);

      expect(Exit.isSuccess(await setup(database, tasks(), 'persistent'))).toBe(
        true,
      );
      expect(await everything(database)).toEqual(recorded);
    });

    it('refuses a breaking change, changing nothing at all', async () => {
      const database = makeDriver();
      const before = tasks();
      expect(Exit.isSuccess(await setup(database, before, 'persistent'))).toBe(
        true,
      );
      await insertTask(database, before);
      const recorded = await everything(database);

      const table = StdTable.define('tasks')
        .primary('pk', 'sk')
        .gsi('GSI1', 'GSI1PK', 'GSI1SK')
        .gsi('GSI2', 'GSI2PK', 'GSI2SK')
        .build();
      const after = StdTable.make(table, {
        tasks: table.entity(TaskEdited).primary().build(),
      });
      const exit = await setup(database, after, 'persistent');

      expect(refusal(exit)).toBeInstanceOf(SetupRefused);
      expect(refusal(exit)?.reason).toBe('breaking');
      expect(refusal(exit)?.message).toMatch(/Task v1/);
      expect(await everything(database)).toEqual(recorded);
      expect(Exit.isSuccess(await setup(database, before, 'persistent'))).toBe(
        true,
      );
    });

    it('can never become disposable', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before);
      const recorded = await everything(database);

      const exit = await setup(database, tasks(), 'disposable');

      expect(refusal(exit)?.reason).toBe('mode-change');
      expect(await everything(database)).toEqual(recorded);
    });

    it('finds rows from before an index through it', async () => {
      const database = makeDriver();
      const table = StdTable.define('tasks').primary('pk', 'sk').build();
      const before = StdTable.make(table, {
        tasks: table.entity(TaskV1).primary().build(),
      });
      await setup(database, before, 'persistent');
      await Effect.runPromise(
        before.entities.tasks
          .insert({ taskId: 't1', title: 'Write' })
          .pipe(Effect.provide(layer(database, before))),
      );

      const exit = await setup(database, indexedTasks(), 'persistent');

      expect(Exit.isSuccess(exit)).toBe(true);
      expect(await rowCount(database)).toBe(1);
      const columns = await query(database, 'PRAGMA table_info("tasks")');
      expect(columns.map(({ name }) => name)).toEqual(
        expect.arrayContaining(['GSI1PK', 'GSI1SK']),
      );
      expect(await titled(database, indexedTasks(), 'Write')).toEqual(['t1']);
      const recorded = await everything(database);
      await setup(database, indexedTasks(), 'persistent');
      expect(await everything(database)).toEqual(recorded);
    });

    it('finds rows through an index whose field a new version changed', async () => {
      const database = makeDriver();
      const before = indexedTasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before);

      const after = upperCaseTasks();
      await setup(database, after, 'persistent');

      expect(await titled(database, after, 'WRITE')).toEqual(['t1']);
      expect(await titled(database, after, 'Write')).toEqual([]);
    });

    it('keeps its old snapshot when a reindex fails, and reindexes on the next setup', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before, 't1');
      await insertTask(database, before, 't2');
      const items = await snapshotItems(database);
      let writes = 0;
      const failing: SQLiteDriver = {
        ...database,
        run: (sql, parameters) =>
          /^(INSERT|UPDATE)/i.test(sql.trim()) && ++writes === 2
            ? Effect.fail(new Error('disk full'))
            : database.run(sql, parameters),
      };
      const after = indexedTasks();

      expect(Exit.isFailure(await setup(failing, after, 'persistent'))).toBe(
        true,
      );
      expect(await snapshotItems(database)).toEqual(items);

      expect(Exit.isSuccess(await setup(database, after, 'persistent'))).toBe(
        true,
      );
      expect(await titled(database, after, 'Write')).toEqual(['t1', 't2']);
    });

    it('keeps the rows of a table that has no snapshot', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before);
      await Effect.runPromise(
        database.run("DELETE FROM tasks WHERE substr(_e, 1, 2) = '__'"),
      );

      expect(Exit.isSuccess(await setup(database, before, 'persistent'))).toBe(
        true,
      );
      expect(await rowCount(database)).toBe(1);
      expect(await snapshotItems(database)).not.toHaveLength(0);
    });

    it('refuses a table under another primary key with no snapshot, writing nothing', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before);
      await Effect.runPromise(
        database.run("DELETE FROM tasks WHERE substr(_e, 1, 2) = '__'"),
      );
      const recorded = await everything(database);

      const table = StdTable.define('tasks').primary('id', 'sort').build();
      const after = StdTable.make(table, {
        tasks: table.entity(TaskV1).primary().build(),
      });
      for (let run = 0; run < 2; run++) {
        const failure = failureOf(await setup(database, after, 'persistent'));
        expect(failure).toMatchObject({ _tag: 'OperationFailure' });
        expect(String((failure as { cause: unknown }).cause)).toMatch(
          /has the primary key \(pk, sk\), not the code's \(id, sort\)/,
        );
        expect(await everything(database)).toEqual(recorded);
      }
      expect(Exit.isSuccess(await setup(database, before, 'persistent'))).toBe(
        true,
      );
      expect(await rowCount(database)).toBe(1);
    });

    it('refuses a caller the types do not reach that declares no mode', async () => {
      const exit = await setup(
        makeDriver(),
        tasks(),
        undefined as unknown as TableMode,
      );
      expect(Exit.isFailure(exit) && String(exit.cause)).toMatch(/has no mode/);
    });

    it('is the same table under another letter case', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'persistent');
      await insertTask(database, before);

      const exit = await Effect.runPromise(
        Effect.exit(
          SQLite.setup(Migrations.make(tasks(TaskEdited)), {
            database,
            mode: 'disposable',
            tableName: 'TASKS',
          }),
        ),
      );

      expect(refusal(exit)?.reason).toBe('mode-change');
      expect(await rowCount(database)).toBe(1);
    });
  });

  describe('a disposable table', () => {
    it('is dropped and recreated on a breaking change, and writable after', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'disposable');
      await insertTask(database, before);

      const after = tasks(TaskEdited);
      expect(Exit.isSuccess(await setup(database, after, 'disposable'))).toBe(
        true,
      );
      expect(await rowCount(database)).toBe(0);
      const listed = await query(database, 'PRAGMA index_list("tasks")');
      expect(listed.map(({ name }) => name)).toContain('idx_tasks_GSI1');

      await Effect.runPromise(
        after.entities.tasks
          .insert({ taskId: 't2', title: 'ok' })
          .pipe(Effect.provide(layer(database, after))),
      );
      expect(Exit.isSuccess(await setup(database, after, 'disposable'))).toBe(
        true,
      );
      expect(await rowCount(database)).toBe(1);
    });

    it('keeps its rows for a change that needs a backfill', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'disposable');
      await insertTask(database, before);

      expect(
        Exit.isSuccess(
          await setup(database, tasks(TaskV1, true), 'disposable'),
        ),
      ).toBe(true);
      expect(await rowCount(database)).toBe(1);
    });

    it('is wiped when it has rows but no snapshot', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'disposable');
      await insertTask(database, before);
      await Effect.runPromise(
        database.run("DELETE FROM tasks WHERE substr(_e, 1, 2) = '__'"),
      );

      expect(Exit.isSuccess(await setup(database, before, 'disposable'))).toBe(
        true,
      );
      expect(await rowCount(database)).toBe(0);
    });

    it('is recreated under a new primary key', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'disposable');
      await insertTask(database, before);

      const table = StdTable.define('tasks').primary('PK', 'SK').build();
      const after = StdTable.make(table, {
        tasks: table.entity(TaskV1).primary().build(),
      });
      expect(Exit.isSuccess(await setup(database, after, 'disposable'))).toBe(
        true,
      );
      const columns = await query(database, 'PRAGMA table_info("tasks")');
      expect(columns.map(({ name }) => name)).toContain('PK');
      await Effect.runPromise(
        after.entities.tasks
          .insert({ taskId: 't2', title: 'ok' })
          .pipe(Effect.provide(layer(database, after))),
      );
      expect(await rowCount(database)).toBe(1);
    });

    it('keeps its rows when nothing changed', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'disposable');
      await insertTask(database, before);

      await setup(database, tasks(), 'disposable');
      expect(await rowCount(database)).toBe(1);
    });

    it('may become persistent, and is then guarded', async () => {
      const database = makeDriver();
      const before = tasks();
      await setup(database, before, 'disposable');
      await insertTask(database, before);

      expect(Exit.isSuccess(await setup(database, before, 'persistent'))).toBe(
        true,
      );
      expect(await rowCount(database)).toBe(1);
      const exit = await setup(database, tasks(TaskEdited), 'persistent');
      expect(refusal(exit)?.reason).toBe('breaking');
      expect(await rowCount(database)).toBe(1);
    });
  });
});

describe.each(inMemoryDrivers)('setups that race on %s', (_, makeDriver) => {
  const interleaved = (database: SQLiteDriver): SQLiteDriver => ({
    run: (sql, parameters) =>
      Effect.yieldNow.pipe(Effect.andThen(database.run(sql, parameters))),
    all: (sql, parameters) =>
      Effect.yieldNow.pipe(Effect.andThen(database.all(sql, parameters))),
    transaction: (statements) =>
      Effect.yieldNow.pipe(Effect.andThen(database.transaction(statements))),
  });

  it('both set up one table, which records one snapshot', async () => {
    const database = makeDriver();
    const racing = interleaved(database);
    const exits = await Effect.runPromise(
      Effect.all(
        [1, 2].map(() =>
          Effect.exit(
            SQLite.setup(Migrations.make(tasks()), {
              database: racing,
              tableName: 'tasks',
              mode: 'persistent',
            }),
          ),
        ),
        { concurrency: 'unbounded' },
      ),
    );

    expect(exits.map(failureOf)).toEqual([undefined, undefined]);
    const items = await snapshotItems(database);
    expect(items.filter(({ _e }) => _e === '__snapshot')).toHaveLength(1);
    const recorded = await everything(database);
    await setup(database, tasks(), 'persistent');
    expect(await everything(database)).toEqual(recorded);
  });

  it('never wipe a table another setup made persistent meanwhile', async () => {
    const database = makeDriver();
    const before = tasks();
    await setup(database, before, 'disposable');
    await insertTask(database, before);

    let raced = false;
    const racing: SQLiteDriver = {
      ...database,
      all: (sql, parameters) =>
        database.all(sql, parameters).pipe(
          Effect.tap(() =>
            raced || !(parameters ?? []).includes('__snapshot')
              ? Effect.void
              : Effect.promise(async () => {
                  raced = true;
                  await setup(database, before, 'persistent');
                  await insertTask(database, before, 't2');
                }),
          ),
        ),
    };

    const exit = await Effect.runPromise(
      Effect.exit(
        SQLite.setup(Migrations.make(tasks(TaskEdited)), {
          database: racing,
          tableName: 'tasks',
          mode: 'disposable',
        }),
      ),
    );

    expect(raced).toBe(true);
    expect(refusal(exit)?.reason).toBe('mode-change');
    expect(await rowCount(database)).toBe(2);
  });
});
