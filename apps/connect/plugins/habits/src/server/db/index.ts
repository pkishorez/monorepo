import type { StdTableService } from '@kestack/std-toolkit/db';

export { CheckRecord } from './check.ts';
export { HabitRecord } from './habit.ts';
export { habitsTable } from './table.ts';

export type HabitsTable = StdTableService<'habits'>;
