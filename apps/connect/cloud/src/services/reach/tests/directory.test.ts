import { describe, expect, it } from 'vitest';
import type { ListedComputer } from '@kestack/connect/heartbeat';
import { directoryOf } from '../fake/runner.ts';

const TODOS = 'a'.repeat(64);
const BOT = 'b'.repeat(64);

const listed = (
  id: string,
  url: string | null,
  statuses: ListedComputer['statuses'] = {},
): ListedComputer => ({
  id,
  name: id,
  url,
  key: `key-${id}`,
  lastSeen: 1_000,
  reachable: url !== null,
  plugins: {
    todos: { hash: TODOS, about: 'To-dos.', mcp: true },
    bot: { hash: BOT, about: 'Chats.', mcp: false },
    '../escape': { hash: BOT, about: '', mcp: false },
  },
  statuses,
});

const home = { id: 'home', name: 'home', email: 'ada@kestack.test' };

describe('the Directory a fake Computer hands its Plugins', () => {
  it('is the one ke-connect would build: itself first at its own address, the rest by name, each Plugin by name', () => {
    const ready = { state: 'Ready', detail: null } as const;
    const { computers } = directoryOf(
      home,
      { todos: ready },
      [
        listed('zed', 'https://zed.computers.fake'),
        listed('home', 'https://stale.computers.fake', { bot: ready }),
        listed('away', null),
      ],
      5_000,
    );
    expect(computers.map(({ id, isSelf }) => ({ id, isSelf }))).toEqual([
      { id: 'home', isSelf: true },
      { id: 'away', isSelf: false },
      { id: 'zed', isSelf: false },
    ]);
    expect(computers[0]).toMatchObject({
      url: 'https://home.computers.fake',
      key: 'fake-key',
    });
    expect(computers[0]!.plugins).toEqual([
      {
        name: 'bot',
        hash: BOT,
        about: 'Chats.',
        mcp: false,
        status: null,
        rpcUrl: `https://home.computers.fake/plugins/bot/${BOT}/rpc`,
        mcpUrl: null,
      },
      {
        name: 'todos',
        hash: TODOS,
        about: 'To-dos.',
        mcp: true,
        status: ready,
        rpcUrl: `https://home.computers.fake/plugins/todos/${TODOS}/rpc`,
        mcpUrl: `https://home.computers.fake/plugins/todos/${TODOS}/mcp`,
      },
    ]);
    expect(
      computers[1]!.plugins.map(({ rpcUrl, mcpUrl }) => ({ rpcUrl, mcpUrl })),
    ).toEqual([
      { rpcUrl: null, mcpUrl: null },
      { rpcUrl: null, mcpUrl: null },
    ]);
    expect(computers[2]!.reachable).toBe(true);
  });
});
