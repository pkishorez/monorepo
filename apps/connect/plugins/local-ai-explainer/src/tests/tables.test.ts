import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import {
  explainerTable,
  SeriesRecord,
  JournalRecord,
  ResponseRecord,
  MigrationRecord,
} from '../tables.ts';
it('keeps the Explainer table safe to ship', async () => {
  await expectTableShippable(explainerTable, './table.snapshot.json');
});
it('reads series, responses and migration markers at every version', async () => {
  await expectUpgradable(JournalRecord);
  await expectUpgradable(SeriesRecord);
  await expectUpgradable(ResponseRecord);
  await expectUpgradable(MigrationRecord);
});
