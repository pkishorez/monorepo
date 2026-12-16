import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { HostRpc } from '../rpc/index.js';

it('keeps Host RPC safe to ship', async () => {
  await expectContractShippable(HostRpc, '../rpc/host-rpc.snapshot.json');
});
