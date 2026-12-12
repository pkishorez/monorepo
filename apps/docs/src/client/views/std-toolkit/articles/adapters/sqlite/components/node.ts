import { Effect, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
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

// The driver: Node's built-in node:sqlite, on a file.
const database = makeNodeSQLite({ path: './board.db' });

// One binding, one config: setup and the layer agree on the table.
const boardSQLite = SQLite.bind(board, { database, mode: 'persistent' });

export const main = Effect.gen(function* () {
  // Once, when the process starts: create or update the table.
  yield* boardSQLite.setup;

  // Then the same program as anywhere else, on this layer.
  yield* board.entities.tasks
    .insert({ boardId: 'work', taskId: 't1', title: 'Plan the week' })
    .pipe(Effect.provide(boardSQLite.layer));
}).pipe(Effect.ensuring(Effect.sync(() => database.close?.())));
