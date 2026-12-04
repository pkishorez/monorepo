import { describe, expect, it } from 'vitest';
import type { InstanceStatuses } from '@kestack/connect-plugin';
import type { ListedComputer } from '@kestack/connect/heartbeat';
import { databaseOf, directoryOf } from '../fake/runner.ts';

const TODOS = 'a'.repeat(64);
const BOT = 'b'.repeat(64);

const READY = { _tag: 'Ready' } as const;

const listed = (
  id: string,
  url: string | null,
  statuses: InstanceStatuses = {},
): ListedComputer => ({
  id,
  name: id,
  url,
  key: `key-${id}`,
  lastSeen: 1_000,
  reachable: url !== null,
  instances: [
    ['todos', 'work', TODOS, 'To-dos.', true],
    ['todos', 'default', TODOS, 'To-dos.', true],
    ['bot', 'default', BOT, 'Chats.', false],
    ['../escape', 'default', BOT, '', false],
  ].map(([plugin, name, hash, about, mcp]) => ({
    plugin: plugin as string,
    name: name as string,
    hash: hash as string,
    about: about as string,
    mcp: mcp as boolean,
    status: statuses[plugin as string]?.[name as string] ?? null,
  })),
});

const home = {
  id: 'home',
  name: 'home',
  email: 'ada@kestack.test',
  docker: true,
};

describe('the Directory a fake Computer hands its Plugins', () => {
  it('is the one ke-connect would build: itself first at its own address, the rest by name, each Instance by Plugin then name', () => {
    const { computers } = directoryOf(
      home,
      { todos: { work: READY } },
      [
        listed('zed', 'https://zed.computers.fake'),
        listed('home', 'https://stale.computers.fake', {
          bot: { default: READY },
        }),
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
    expect(computers[0]!.instances).toEqual([
      {
        plugin: 'bot',
        name: 'default',
        hash: BOT,
        about: 'Chats.',
        mcp: false,
        status: null,
        rpcUrl: `https://home.computers.fake/plugins/bot/default/${BOT}/rpc`,
        mcpUrl: null,
      },
      {
        plugin: 'todos',
        name: 'default',
        hash: TODOS,
        about: 'To-dos.',
        mcp: true,
        status: null,
        rpcUrl: `https://home.computers.fake/plugins/todos/default/${TODOS}/rpc`,
        mcpUrl: `https://home.computers.fake/plugins/todos/default/${TODOS}/mcp`,
      },
      {
        plugin: 'todos',
        name: 'work',
        hash: TODOS,
        about: 'To-dos.',
        mcp: true,
        status: READY,
        rpcUrl: `https://home.computers.fake/plugins/todos/work/${TODOS}/rpc`,
        mcpUrl: `https://home.computers.fake/plugins/todos/work/${TODOS}/mcp`,
      },
    ]);
    expect(
      computers[1]!.instances.map(({ rpcUrl, mcpUrl }) => ({ rpcUrl, mcpUrl })),
    ).toEqual([
      { rpcUrl: null, mcpUrl: null },
      { rpcUrl: null, mcpUrl: null },
      { rpcUrl: null, mcpUrl: null },
    ]);
    expect(computers[2]!.reachable).toBe(true);
  });

  it('gives each Instance its own database, named by Computer, Plugin and Instance', () => {
    const names = [
      { plugin: 'todos', name: 'default' },
      { plugin: 'todos', name: 'work' },
      { plugin: 'bot', name: 'work' },
    ].map((at) => databaseOf(home, at));
    expect(new Set(names).size).toBe(3);
    expect(names[1]).toBe('connect-fake:home:todos:work');
  });
});
