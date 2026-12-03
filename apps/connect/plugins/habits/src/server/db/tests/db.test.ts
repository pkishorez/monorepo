import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { CheckRecord, HabitRecord, habitsTable } from '../index.ts';

it('keeps the habits table safe to ship', async () => {
  await expectTableShippable(habitsTable, './table.snapshot.json');
});

it('reads a Habit at every version it could have been stored at', async () => {
  await expectUpgradable(HabitRecord);
});

it('reads a Check at every version it could have been stored at', async () => {
  await expectUpgradable(CheckRecord);
});
