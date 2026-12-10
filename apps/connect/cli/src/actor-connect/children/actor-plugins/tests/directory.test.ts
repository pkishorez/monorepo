import { describe, expect, it } from 'vitest';
import type { ListedComputer } from '@kestack/connect-protocol/heartbeat';
import { directoryFrom } from '../logic/shared/directory.js';

const HASH = 'a'.repeat(64);

const computer = (id: string, name: string): ListedComputer => ({
  id,
  name,
  url: `https://${id}.test`,
  key: `key-${id}`,
  lastSeen: 0,
  reachable: true,
  plugins: [
    {
      plugin: 'todos',
      hash: HASH,
      about: 'To-dos',
      mcp: true,
      status: { _tag: 'Ready' },
    },
    {
      plugin: 'bot',
      hash: HASH,
      about: 'Chats',
      mcp: false,
      status: null,
    },
    {
      plugin: 'Not A Name',
      hash: HASH,
      about: 'To-dos',
      mcp: true,
      status: null,
    },
  ],
});

describe('the Directory', () => {
  it('lists each Computer’s Plugins, this Computer first with its own Address and Statuses', () => {
    const directory = directoryFrom({
      self: {
        id: 'b',
        address: { url: 'https://live.test', key: 'live' },
        statuses: { todos: { _tag: 'Starting', line: 'opening' } },
      },
      computers: [computer('a', 'Ada'), computer('b', 'Bea')],
      answeredAt: 0,
      at: 1,
    });
    const [self, other] = directory.computers;
    expect(self).toMatchObject({ id: 'b', isSelf: true, key: 'live' });
    expect(self?.plugins).toEqual([
      {
        plugin: 'bot',
        hash: HASH,
        about: 'Chats',
        mcp: false,
        status: null,
        rpcUrl: `https://live.test/plugins/bot/${HASH}/rpc`,
        mcpUrl: null,
      },
      {
        plugin: 'todos',
        hash: HASH,
        about: 'To-dos',
        mcp: true,
        status: { _tag: 'Starting', line: 'opening' },
        rpcUrl: `https://live.test/plugins/todos/${HASH}/rpc`,
        mcpUrl: `https://live.test/plugins/todos/${HASH}/mcp`,
      },
    ]);
    expect(other).toMatchObject({ id: 'a', isSelf: false, reachable: true });
    expect(other?.plugins.map(({ status }) => status)).toEqual([
      null,
      { _tag: 'Ready' },
    ]);
  });

  it('marks every other Computer unreachable once Cloud has not answered for a while', () => {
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
