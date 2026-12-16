import { describe, expect, it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { HeartbeatApi } from '../heartbeat.js';
import { readContracts, writeContracts } from '../paths.js';

it('keeps the Heartbeat safe to ship', async () => {
  await expectContractShippable(HeartbeatApi, '../heartbeat.snapshot.json');
});

describe('the contracts header', () => {
  it('carries the generations a CLI was built with, and reads back the same', () => {
    const told = { heartbeat: 1, agents: 2, chats: 3 };
    expect(writeContracts(told)).toBe('heartbeat=1,agents=2,chats=3');
    expect(readContracts(writeContracts(told))).toEqual(told);
  });

  it('reads nothing from an older CLI, which sends no header, or from noise', () => {
    expect(readContracts(null)).toBeNull();
    expect(readContracts('heartbeat=one')).toBeNull();
    expect(readContracts('')).toBeNull();
  });
});
