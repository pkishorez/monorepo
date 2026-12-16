import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { HeartbeatApi } from '../heartbeat.js';

it('keeps the Heartbeat safe to ship', async () => {
  await expectContractShippable(HeartbeatApi, '../heartbeat.snapshot.json');
});
