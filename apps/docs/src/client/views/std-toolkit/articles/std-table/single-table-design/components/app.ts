import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { ESchema, EntityESchema } from '@kestack/std-toolkit/eschema';

// The three shapes of the task board.
const Board = EntityESchema.make('Board', 'boardId', {
  name: Schema.String,
}).build();
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();
const Settings = ESchema.make('Settings', {
  theme: Schema.Literals(['light', 'dark']),
}).build();

// One table for the whole app: a name, and its two key columns.
const table = StdTable.define('board').primary('pk', 'sk').build();

// Every kind defined on that one table. Each says which of its fields
// make its keys; std-toolkit writes the keys themselves.
const boards = table.entity(Board).primary().build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const settings = table.singleEntity(Settings).default({ theme: 'light' });

// The table and every kind it holds, made into one value you call.
export const app = StdTable.make(table, { boards, tasks, settings });
