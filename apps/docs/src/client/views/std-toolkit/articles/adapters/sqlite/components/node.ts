import { Effect, Schema } from 'effect';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable } from '@kestack/std-toolkit/table';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { NodeSQLite } from '@kestack/std-toolkit/sqlite/node';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

// The database: Node's built-in node:sqlite, on a file.
const database = NodeSQLite.database({ path: './board.db' });

export const main = Effect.gen(function* () {
  // Once, when the process starts: create or update the table.
  yield* SQLite.setup(Migrations.make(board), {
    database,
    tableName: 'board',
    mode: 'persistent',
  });

  // Then the same program as anywhere else, on this layer.
  yield* board.entities.tasks
    .insert({ boardId: 'work', taskId: 't1', title: 'Plan the week' })
    .pipe(
      Effect.provide(SQLite.layer(board, { database, tableName: 'board' })),
    );
}).pipe(Effect.ensuring(Effect.sync(() => database.close?.())));
