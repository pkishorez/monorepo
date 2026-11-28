import { describe, expect, it } from 'vitest';
import {
  type ListedComputer,
  sameComputers,
} from '../../server/rpc/heartbeat/contract/index.js';
import { directoryOf } from '../logic/index.js';
import { refusedOf, runnable } from '../logic/shared/index.js';
import { inputOf, release } from './fixtures/world.js';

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
  plugins: {
    todos: { hash: HASH, about: 'Keeps todos.', mcp: false },
    code: { hash: HASH, about: 'Writes code.', mcp: true },
  },
  statuses: { code: { state: 'Ready', detail: null } },
});

const model = {
  computers: [
    computer('zed', 'Zed', 'https://zed.test'),
    computer('me', 'Mine', 'https://stale.test'),
    computer('bea', 'Bea', null),
  ],
  address: { url: 'https://me.test', key: 'live-key' },
  statuses: { todos: { state: 'Starting', detail: 'migrating' } } as const,
  answeredAt: 1_000,
  checkedAt: 1_000,
};

describe('the Directory', () => {
  it('lists this Computer first, then the rest by name, each Plugin by name', () => {
    const { computers } = directoryOf(model, 'me');
    expect(computers.map((each) => [each.id, each.isSelf])).toEqual([
      ['me', true],
      ['bea', false],
      ['zed', false],
    ]);
    expect(computers[0]!.plugins.map((each) => each.name)).toEqual([
      'code',
      'todos',
    ]);
  });

  it('gives this Computer its own live Address and Statuses, not the Cloud’s copy', () => {
    const [self] = directoryOf(model, 'me').computers;
    expect(self).toMatchObject({ url: 'https://me.test', key: 'live-key' });
    expect(self!.plugins).toEqual([
      {
        name: 'code',
        hash: HASH,
        about: 'Writes code.',
        mcp: true,
        status: null,
        rpcUrl: `https://me.test/plugins/code/${HASH}/rpc`,
        mcpUrl: `https://me.test/plugins/code/${HASH}/mcp`,
      },
      {
        name: 'todos',
        hash: HASH,
        about: 'Keeps todos.',
        mcp: false,
        status: { state: 'Starting', detail: 'migrating' },
        rpcUrl: `https://me.test/plugins/todos/${HASH}/rpc`,
        mcpUrl: null,
      },
    ]);
  });

  it('keeps the Cloud’s Address and Statuses for another Computer, and no URLs without one', () => {
    const [, bea, zed] = directoryOf(model, 'me').computers;
    expect(zed).toMatchObject({ url: 'https://zed.test', key: 'zed-key' });
    expect(zed!.plugins[0]).toMatchObject({
      status: { state: 'Ready', detail: null },
      rpcUrl: `https://zed.test/plugins/code/${HASH}/rpc`,
    });
    expect(bea!.plugins.map((each) => [each.rpcUrl, each.mcpUrl])).toEqual([
      [null, null],
      [null, null],
    ]);
  });

  it('leaves out a Plugin whose name no Plugin can have', () => {
    const odd = {
      ...computer('me', 'Mine', 'https://me.test'),
      plugins: {
        '../escape': { hash: HASH, about: '', mcp: false },
        code: { hash: HASH, about: 'Writes code.', mcp: true },
      },
    };
    const [self] = directoryOf({ ...model, computers: [odd] }, 'me').computers;
    expect(self!.plugins.map((each) => each.name)).toEqual(['code']);
  });

  it('uses the Cloud’s copy for this Computer until its Tunnel has an Address', () => {
    const [self] = directoryOf({ ...model, address: null }, 'me').computers;
    expect(self).toMatchObject({ url: 'https://stale.test', key: 'me-key' });
  });
});

describe('a Directory gone stale', () => {
  it('keeps every other Computer reachable while Connect Cloud answered within the online window', () => {
    const { computers } = directoryOf({ ...model, checkedAt: 45_999 }, 'me');
    expect(computers.map((each) => [each.id, each.reachable])).toEqual([
      ['me', true],
      ['bea', false],
      ['zed', true],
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

  it('marks every other Computer unreachable before any answer', () => {
    const { computers } = directoryOf({ ...model, answeredAt: null }, 'me');
    expect(computers.find((each) => each.id === 'zed')?.reachable).toBe(false);
  });
});

describe('comparing the Computers of two answers', () => {
  const before = model.computers;

  it('takes a change of lastSeen alone as no change', () => {
    const after = before.map((each) => ({ ...each, lastSeen: 99 }));
    expect(sameComputers(before, after)).toBe(true);
  });

  it('sees a new Key, a Computer gone or one reachable no more', () => {
    const [zed, me, bea] = before;
    expect(sameComputers(before, [{ ...zed!, key: 'new' }, me!, bea!])).toBe(
      false,
    );
    expect(sameComputers(before, [zed!, me!])).toBe(false);
    expect(
      sameComputers(before, [{ ...zed!, reachable: false }, me!, bea!]),
    ).toBe(false);
  });
});

describe('a Plugin ke-connect cannot run', () => {
  const deep = inputOf();
  const homed = {
    settings: {
      ...deep.settings,
      pluginHome: {
        ...deep.settings.pluginHome,
        sockets: { prefix: `/${'x'.repeat(70)}/`, suffix: '.sock' },
      },
    },
  };
  const plugins = { code: release('a'), [`a${'b'.repeat(30)}`]: release('b') };

  it('is left out, with why, when its Host socket path is too long for a socket', () => {
    expect(Object.keys(runnable(homed, plugins))).toEqual(['code']);
    expect(refusedOf(homed, plugins)).toEqual({
      [`a${'b'.repeat(30)}`]: expect.stringMatching(
        /^its Host socket .+\.host\.sock is longer than 103 bytes$/,
      ),
    });
  });
});
