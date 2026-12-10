import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { ComputerRow, PickedRow } from '../ui/store/replica/connect.ts';
import { deviceTable, LastAccount } from '../ui/store/tree/tree.ts';

it('keeps the device table safe to ship', async () => {
  await expectTableShippable(deviceTable, './device-table.snapshot.json');
});

it('reads each record at every version it could have been stored at', async () => {
  await expectUpgradable(LastAccount);
  await expectUpgradable(ComputerRow);
  await expectUpgradable(PickedRow);
});
