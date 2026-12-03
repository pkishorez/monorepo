import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const SHELF = 'habits';

const HabitRecord = EntityESchema.make('Habit', 'id', {
  shelf: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
}).build();

const CheckRecord = EntityESchema.make('Check', 'day', {
  habit: Schema.String,
}).build();

const table = StdTable.define('habits').primary('pk', 'sk').build();

const habits = table
  .entity(HabitRecord)
  .primary({ pk: ['shelf'] })
  .build();

const checks = table
  .entity(CheckRecord)
  .primary({ pk: ['habit'] })
  .build();

export const habitsTable = StdTable.make(table, { habits, checks });
