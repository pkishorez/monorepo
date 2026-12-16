import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { HostApi } from '../host.js';

it('keeps the Host API safe to ship', async () => {
  await expectContractShippable(HostApi, '../host-api.snapshot.json');
});
