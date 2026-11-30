import { describe, expect, it } from 'vitest';
import type { ListedComputer } from '../../heartbeat/contract/index.js';
import { directoryFrom } from '../contract/index.js';

const HASH = 'a'.repeat(64);

const computer = (id: string, name: string): ListedComputer => ({
  id,
  name,
  url: `https://${id}.test`,
  key: `key-${id}`,
  lastSeen: 0,
  reachable: true,
  instances: [
    {
      plugin: 'todos',
      name: 'work',
      hash: HASH,
      about: 'To-dos',
      mcp: true,
      status: { _tag: 'Ready' },
    },
    {
      plugin: 'bot',
      name: 'default',
      hash: HASH,
      about: 'Chats',
      mcp: false,
      status: null,
    },
    {
      plugin: 'todos',
      name: 'Not A Name',
      hash: HASH,
      about: 'To-dos',
      mcp: true,
      status: null,
    },
  ],
});

describe('the Directory', () => {
  it('lists each Computer’s Instances, this Computer first with its own Address and Statuses', () => {
    const directory = directoryFrom({
      self: {
        id: 'b',
        address: { url: 'https://live.test', key: 'live' },
        statuses: { todos: { work: { _tag: 'Starting', line: 'opening' } } },
      },
      computers: [computer('a', 'Ada'), computer('b', 'Bea')],
      answeredAt: 0,
      at: 1,
    });
    const [self, other] = directory.computers;
    expect(self).toMatchObject({ id: 'b', isSelf: true, key: 'live' });
    expect(self?.instances).toEqual([
      {
        plugin: 'bot',
        name: 'default',
        hash: HASH,
        about: 'Chats',
        mcp: false,
        status: null,
        rpcUrl: `https://live.test/plugins/bot/default/${HASH}/rpc`,
        mcpUrl: null,
      },
      {
        plugin: 'todos',
        name: 'work',
        hash: HASH,
        about: 'To-dos',
        mcp: true,
        status: { _tag: 'Starting', line: 'opening' },
        rpcUrl: `https://live.test/plugins/todos/work/${HASH}/rpc`,
        mcpUrl: `https://live.test/plugins/todos/work/${HASH}/mcp`,
      },
    ]);
    expect(other).toMatchObject({ id: 'a', isSelf: false, reachable: true });
    expect(other?.instances.map(({ status }) => status)).toEqual([
      null,
      { _tag: 'Ready' },
    ]);
  });

  it('marks every other Computer unreachable once Connect Cloud has not answered for a while', () => {
    const directory = directoryFrom({
      self: { id: 'b', address: null, statuses: {} },
      computers: [computer('a', 'Ada'), computer('b', 'Bea')],
      answeredAt: 0,
      at: 60_000,
    });
    expect(directory.computers.map(({ reachable }) => reachable)).toEqual([
      true,
      false,
    ]);
  });
});
