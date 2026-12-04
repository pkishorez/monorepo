import { StdTable } from '@kestack/std-toolkit/db';
import { CheckRecord } from './check.ts';
import { HabitRecord } from './habit.ts';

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
