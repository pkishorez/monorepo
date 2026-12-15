import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { deviceTable, LastAccount } from '../store/tree/tree.ts';

it('keeps the device table safe to ship', async () => {
  await expectTableShippable(deviceTable, './device-table.snapshot.json');
});

it('reads the last account at every version it could have been stored at', async () => {
  await expectUpgradable(LastAccount);
});
