import { describe, expect, it } from 'vitest';
import {
  type ListedComputer,
  sameComputers,
} from '../../server/rpc/heartbeat/contract/index.js';
import {
  directoryOf,
  homeOf,
  keyOf,
  listedOf,
  statusesAfter,
} from '../children/actor-plugins/logic/shared/index.js';
import { inputOf, plugin } from './fixtures/world.js';

const HASH = 'a'.repeat(64);

const computer = (
  id: string,
  name: string,
  url: string | null,
): ListedComputer => ({
  id,
  name,
  url,
  key: `${id}-key`,
  lastSeen: 7,
  reachable: url !== null,
  plugins: [
    {
      plugin: 'todos',
      hash: HASH,
      about: 'Keeps todos.',
      mcp: false,
      status: null,
    },
    {
      plugin: 'code',
      hash: HASH,
      about: 'Writes code.',
      mcp: true,
      status: { _tag: 'Ready' },
    },
  ],
});

const model = {
  computers: [
    computer('zed', 'Zed', 'https://zed.test'),
    computer('me', 'Mine', 'https://stale.test'),
    computer('bea', 'Bea', null),
  ],
  address: { url: 'https://me.test', key: 'live-key' },
  statuses: { todos: { _tag: 'Starting', line: 'migrating' } },
  answeredAt: 1_000,
  checkedAt: 1_000,
} as const;

describe('the Directory', () => {
  it('lists this Computer first, then the rest by name, each Plugin by name', () => {
    const { computers } = directoryOf(model, 'me');
    expect(computers.map((each) => [each.id, each.isSelf])).toEqual([
      ['me', true],
      ['bea', false],
      ['zed', false],
    ]);
    expect(computers[0]!.plugins.map((each) => each.plugin)).toEqual([
      'code',
      'todos',
    ]);
  });

  it('gives this Computer its own live Address and Statuses, not the Cloud’s copy', () => {
    const [self] = directoryOf(model, 'me').computers;
    expect(self).toMatchObject({ url: 'https://me.test', key: 'live-key' });
    expect(self!.plugins).toEqual([
      {
        plugin: 'code',
        hash: HASH,
        about: 'Writes code.',
        mcp: true,
        status: null,
        rpcUrl: `https://me.test/plugins/code/${HASH}/rpc`,
        mcpUrl: `https://me.test/plugins/code/${HASH}/mcp`,
      },
      {
        plugin: 'todos',
        hash: HASH,
        about: 'Keeps todos.',
        mcp: false,
        status: { _tag: 'Starting', line: 'migrating' },
        rpcUrl: `https://me.test/plugins/todos/${HASH}/rpc`,
        mcpUrl: null,
      },
    ]);
  });

  it('marks every other Computer unreachable once the last answer is older than the online window', () => {
    const { computers } = directoryOf({ ...model, checkedAt: 46_000 }, 'me');
    expect(computers.map((each) => [each.id, each.reachable])).toEqual([
      ['me', true],
      ['bea', false],
      ['zed', false],
    ]);
  });
});

describe('comparing the Computers of two answers', () => {
  const before = model.computers;

  it('takes a change of lastSeen alone as no change', () => {
    const after = before.map((each) => ({ ...each, lastSeen: 99 }));
    expect(sameComputers(before, after)).toBe(true);
  });

  it('sees a new Key, or a Computer gone', () => {
    const [zed, me, bea] = before;
    expect(sameComputers(before, [{ ...zed!, key: 'new' }, me!, bea!])).toBe(
      false,
    );
    expect(sameComputers(before, [zed!, me!])).toBe(false);
  });
});

describe('the Plugins Cloud lists', () => {
  it('refuses one whose name cannot be a folder name, saying why', () => {
    const listed = listedOf([
      plugin('code', 'a'),
      plugin('../up', 'b'),
      plugin('Upper', 'c'),
    ]);
    expect(Object.keys(listed.plugins)).toEqual(['code']);
    expect(listed.refused).toEqual({
      '../up': 'its name, "../up", is no folder name',
      Upper: 'its name, "Upper", is no folder name',
    });
  });

  it('keys a running one by its Version and restarts, and a stopped one by neither', () => {
    expect(keyOf(plugin('code', 'a'), 2)).toBe(`code@${HASH}#2`);
    expect(keyOf(plugin('code', 'a', { running: false }), 2)).toBe(
      'code@stopped',
    );
  });

  it('keeps a Status while its key holds, and starts the others over', () => {
    const before = {
      ...inputOf(),
      ...listedOf([plugin('code', 'a'), plugin('notes', 'e')]),
      restarts: {},
      statuses: {
        code: { _tag: 'Ready' },
        notes: { _tag: 'Ready' },
      },
    } as never;
    const next = listedOf([
      plugin('code', 'a'),
      plugin('notes', 'f'),
      plugin('todos', 'g', { running: false }),
      plugin('No', 'h'),
    ]);
    expect(statusesAfter(before, next)).toEqual({
      code: { _tag: 'Ready' },
      notes: { _tag: 'Preparing' },
      todos: { _tag: 'Stopped' },
      No: { _tag: 'Failed', why: 'its name, "No", is no folder name' },
    });
  });

  it('gives each Plugin its own folder in the Computer’s, for its data and its log', () => {
    expect(homeOf({ home: inputOf().settings.home }, 'code')).toEqual({
      data: '/share/kestack/connect/main/plugins/code/data',
      log: '/share/kestack/connect/main/plugins/code/plugin.log',
    });
  });
});
