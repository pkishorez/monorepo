import { Migrations } from '../../migrations/index.js';
import BetterSqlite3 from 'better-sqlite3';
import { Effect, Schema, type Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../../std-table/table/index.js';
import type { StdTableService } from '../../std-table/shared/table-contract/index.js';
import {
  DurableObjectSQLite,
  type DurableObjectSQLiteStorage,
} from '../drivers/durable-object/index.js';
import { SQLite } from '../index.js';
import { fakeDurableObjectStorage } from './drivers.js';

const tasks = (title: Schema.Codec<string, string> = Schema.String) => {
  const table = StdTable.define('tasks').primary('pk', 'sk').build();
  const task = table
    .entity(EntityESchema.make('Task', 'taskId', { title }).build())
    .primary()
    .build();
  return StdTable.make(table, { tasks: task });
};

interface State {
  readonly storage: DurableObjectSQLiteStorage;
  readonly blockConcurrencyWhile: <T>(callback: () => Promise<T>) => Promise<T>;
}

class TasksObject {
  private readonly code: ReturnType<typeof tasks>;
  private readonly layer: Layer.Layer<StdTableService<'tasks'>>;
  readonly ready: Promise<void>;

  constructor(state: State, code: ReturnType<typeof tasks>) {
    this.code = code;
    const database = DurableObjectSQLite.database({ storage: state.storage });
    this.layer = SQLite.layer(code, { database, tableName: 'tasks' });
    this.ready = state.blockConcurrencyWhile(() =>
      Effect.runPromise(
        SQLite.setup(Migrations.make(code), {
          database,
          tableName: 'tasks',
          mode: 'persistent',
        }),
      ),
    );
  }

  async add(taskId: string) {
    await this.ready;
    await Effect.runPromise(
      this.code.entities.tasks
        .insert({ taskId, title: 'Write' })
        .pipe(Effect.provide(this.layer)),
    );
  }
}

const state = (database: BetterSqlite3.Database): State => ({
  storage: fakeDurableObjectStorage(database),
  blockConcurrencyWhile: (callback) => callback(),
});

describe('SQLite setup in a Durable Object', () => {
  it('sets up the table in the constructor, before any request', async () => {
    const database = new BetterSqlite3(':memory:');
    const object = new TasksObject(state(database), tasks());
    await object.add('t1');

    const restarted = new TasksObject(state(database), tasks());
    await restarted.add('t2');
    expect(
      database
        .prepare("SELECT count(*) AS n FROM tasks WHERE _e = 'Task'")
        .get(),
    ).toEqual({ n: 2 });
  });

  it('refuses to open under a breaking change, keeping its data', async () => {
    const database = new BetterSqlite3(':memory:');
    await new TasksObject(state(database), tasks()).add('t1');

    const broken = new TasksObject(
      state(database),
      tasks(Schema.String.check(Schema.isMaxLength(3))),
    );

    await expect(broken.ready).rejects.toMatchObject({
      _tag: 'SetupRefused',
      reason: 'breaking',
    });
    await expect(broken.add('t2')).rejects.toBeDefined();
    expect(
      database
        .prepare("SELECT count(*) AS n FROM tasks WHERE _e = 'Task'")
        .get(),
    ).toEqual({ n: 1 });
  });
});
