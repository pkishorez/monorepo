import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { ComputerRow, PluginRow, TabRow } from '../logic/shared/index.ts';

it('reads each kept listing row at every version it could have been stored at', async () => {
  await expectUpgradable(ComputerRow);
  await expectUpgradable(PluginRow);
  await expectUpgradable(TabRow);
});
