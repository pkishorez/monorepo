import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { keConnectTable } from '../real/index.js';
import {
  AgentsOnSchema,
  AuthWorkerSchema,
  ConnectionSchema,
  ForcedSchema,
  ModelsSchema,
} from '../real/table.js';

it('keeps the ke-connect table safe to ship, the same as v1 kept it', async () => {
  await expectTableShippable(
    keConnectTable,
    './ke-connect-table.snapshot.json',
  );
});

it('reads each record at every version it could have been stored at', async () => {
  await expectUpgradable(ConnectionSchema);
  await expectUpgradable(AuthWorkerSchema);
  await expectUpgradable(ForcedSchema);
  await expectUpgradable(AgentsOnSchema);
  await expectUpgradable(ModelsSchema);
});
