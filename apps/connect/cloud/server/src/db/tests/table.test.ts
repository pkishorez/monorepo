import { it } from 'vitest';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { connectTable } from '../index.ts';

it('keeps the table safe to ship', async () => {
  await expectTableShippable(connectTable, './table.snapshot.json');
});
