import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { KnownDoors, doorsTable } from '../table.ts';

it('keeps the doors table safe to ship', async () => {
  await expectTableShippable(doorsTable, './doors-table.snapshot.json');
});

it('reads the known doors at every version they could have been stored at', async () => {
  await expectUpgradable(KnownDoors);
});
