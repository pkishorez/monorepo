import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { HubApi } from '../hub.js';

it('keeps the Hub line safe to ship', async () => {
  await expectContractShippable(HubApi, '../hub.snapshot.json');
});
