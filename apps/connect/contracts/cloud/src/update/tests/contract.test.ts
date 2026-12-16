import { describe, expect, it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { brokenContracts, CLI_CONTRACTS } from '../generations.js';
import { UpdateApi } from '../update.js';

it('keeps the update call safe to ship', async () => {
  await expectContractShippable(UpdateApi, '../update.snapshot.json');
});

describe('brokenContracts', () => {
  const own = { heartbeat: 1, agents: 2, chats: 3 };

  it('names each contract both know at another generation', () => {
    expect(brokenContracts({ heartbeat: 1, agents: 1, chats: 4 }, own)).toEqual(
      ['agents', 'chats'],
    );
  });

  it('finds nothing when the generations match, or a side never said them', () => {
    expect(brokenContracts(own, own)).toEqual([]);
    expect(brokenContracts(null, own)).toEqual([]);
    expect(brokenContracts({ heartbeat: 1 }, own)).toEqual([]);
  });

  it('reads the generations from the committed snapshots', () => {
    expect(Object.keys(CLI_CONTRACTS)).toEqual([
      'heartbeat',
      'agents',
      'chats',
    ]);
    expect(Object.values(CLI_CONTRACTS).every((each) => each >= 1)).toBe(true);
  });
});
