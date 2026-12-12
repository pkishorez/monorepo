import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { ItemRecord, libraryTable } from '../tables.ts';

it('keeps the library table safe to ship', async () => {
  await expectTableShippable(libraryTable, './table.snapshot.json');
});

it('reads an Item at every version it could have been stored at', async () => {
  await expectUpgradable(ItemRecord);
});
