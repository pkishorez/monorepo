import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { Task } from '../../board/board.ts';

// Settings have no id, since there is only one: a plain ESchema.
export const Settings = ESchema.make('Settings', {
  theme: Schema.Literals(['light', 'dark']),
  weekStartsOn: Schema.Literals(['monday', 'sunday']),
}).build();

// The same table as the tasks, now holding settings too, with the value
// they have until saved.
const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const settings = table
  .singleEntity(Settings)
  .default({ theme: 'light', weekStartsOn: 'monday' });

export const board = StdTable.make(table, { tasks, settings });
