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

export const habitsTable = StdTable.make('habits').primary('pk', 'sk').build();

export const habitRecords = habitsTable
  .entity(HabitRecord)
  .primary({ pk: ['shelf'] })
  .build();

export const checkRecords = habitsTable
  .entity(CheckRecord)
  .primary({ pk: ['habit'] })
  .build();
