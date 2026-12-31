import { StdTable } from '@kestack/std-toolkit/table';
import { Task } from './task.ts';

// One table, with a partition key and a sort key.
const table = StdTable.define('board').primary('pk', 'sk').build();

// Task on it: tasks on the same board share a partition.
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();

// The table and its entities, made into the one thing you call.
export const board = StdTable.make(table, { tasks });
