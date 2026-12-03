import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { boardTable, CardRecord } from '../index.ts';

it('keeps the board table safe to ship', async () => {
  await expectTableShippable(boardTable, './table.snapshot.json');
});

it('reads a Card at every version it could have been stored at', async () => {
  await expectUpgradable(CardRecord);
});
