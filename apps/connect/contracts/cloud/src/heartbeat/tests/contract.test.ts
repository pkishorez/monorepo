import { describe, expect, it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { HeartbeatApi } from '../heartbeat.js';
import { readContracts, writeContracts } from '../paths.js';
import { outdatedLine } from '../versions.js';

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

describe('outdatedLine', () => {
  const own = { heartbeat: 2, agents: 1, chats: 1 };

  it('lets in a CLI on the same Heartbeat, whatever its other contracts say', () => {
    expect(outdatedLine(own, own)).toBeNull();
    expect(outdatedLine({ ...own, chats: 9 }, own)).toBeNull();
  });

  it('refuses a CLI that sends no generations, or another Heartbeat, with the update line', () => {
    const line =
      'This CLI is too old for Cloud: run `npm i -g @kestack/connect@latest`, then start it again.';
    expect(outdatedLine(null, own)).toBe(line);
    expect(outdatedLine({ ...own, heartbeat: 1 }, own)).toBe(line);
    expect(outdatedLine({ agents: 1, chats: 1 }, own)).toBe(line);
  });
});
