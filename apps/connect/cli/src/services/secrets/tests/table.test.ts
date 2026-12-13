import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { secretsTable } from '../real/index.js';
import { SecretSchema } from '../real/table.js';

it('keeps the secrets table safe to ship', async () => {
  await expectTableShippable(secretsTable, './secrets-table.snapshot.json');
});

it('reads each Secret at every version it could have been stored at', async () => {
  await expectUpgradable(SecretSchema);
});
