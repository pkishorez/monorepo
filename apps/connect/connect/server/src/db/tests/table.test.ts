import { it } from 'vitest';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { connectServerTable } from '../index.ts';

it('keeps the table safe to ship', async () => {
  await expectTableShippable(connectServerTable, './table.snapshot.json');
});
