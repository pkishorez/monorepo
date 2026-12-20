import { it } from 'vitest';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';

import { devtoolsTable } from '../index.js';

it('keeps the table safe to ship', async () => {
  await expectTableShippable(devtoolsTable, './table.snapshot.json');
});
