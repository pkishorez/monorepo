import { it } from 'vitest';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { pocketTable } from './index.ts';

it('keeps the pocket table safe to ship', async () => {
  await expectTableShippable(pocketTable, './pocket-table.snapshot.json');
});
