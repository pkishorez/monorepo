import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

// The Task you built in Evolving schema, with all three versions.
export const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
})
  .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
    ...v1,
    priority: 'low' as const,
  }))
  .evolve('v3', { done: Schema.Boolean }, (v2) => ({ ...v2, done: false }))
  .build();

// A table to keep it in. The StdTable Part is all about these lines.
const table = StdTable.define('board').primary('pk', 'sk').build();

// Task on the table: the entity. Tasks on one board sit together.
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();

// The table with its entities. Every call goes through it: board.entities.tasks.
export const board = StdTable.make(table, { tasks });
