import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  Day,
  Habit,
  HabitNotFound,
  Listed,
  Name,
} from '../../../../contract/index.ts';
import { habitsTable } from '../../../db/index.ts';

export const SHELF = 'habits';

export const HabitsMessage = Schema.TaggedUnion({
  Opened: { habits: Schema.Array(Habit) },
  OpenFailed: { why: Schema.String },
  Added: { habit: Habit },
  Renamed: { id: Schema.String, name: Schema.String },
  Marked: { id: Schema.String, day: Schema.String, done: Schema.Boolean },
  Removed: { id: Schema.String },
});
export type HabitsMessage = typeof HabitsMessage.Type;

export const HabitsShape = Actor.define('Habits', {
  description:
    'Every daily habit kept on this Computer, each with the days it was done, read from the table once and kept in step with it.',
  requires: [StdTableService(habitsTable.logicalName)],
  model: { habits: Schema.Array(Habit) },
  state: { Opening: {}, Open: {}, Failed: { why: Schema.String } },
  message: HabitsMessage,
  operations: {
    watch: { stream: Schema.Array(Habit) },
    list: { args: { today: Day }, result: Schema.Array(Listed) },
    add: { args: { name: Name }, result: Habit },
    rename: {
      args: { id: Schema.String, name: Name },
      result: Habit,
      error: HabitNotFound,
    },
    mark: {
      args: { id: Schema.String, day: Day, done: Schema.Boolean },
      result: Habit,
      error: HabitNotFound,
    },
    remove: {
      args: { id: Schema.String },
      result: Schema.Void,
      error: HabitNotFound,
    },
  },
});
