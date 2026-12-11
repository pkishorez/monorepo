import { describe, expect, it } from 'vitest';
import type { Computer, ComputerPlugin } from '../../../logic/shared/index.ts';
import { appGroupsOf, groupingOf } from '../logic/shared/index.ts';

const plugin = (
  name: string,
  overrides: Partial<ComputerPlugin> = {},
): ComputerPlugin => ({
  plugin: name,
  title: null,
  on: true,
  runner: 'process',
  running: true,
  status: { _tag: 'Ready' },
  update: null,
  takesLinks: false,
  ...overrides,
});

const computer = (
  id: string,
  plugins: ReadonlyArray<ComputerPlugin>,
  overrides: Partial<Computer> = {},
): Computer => ({
  id,
  name: id,
  reported: id,
  kind: 'mac',
  online: true,
  lastSeen: 0,
  outdated: false,
  plugins,
  ...overrides,
});

const LIST = [
  { name: 'todos', source: 'github.com/a/b#todos' },
  { name: 'diary', source: 'github.com/a/b#diary' },
];

const TODOS = 'https://todos-plugin.kishore.app/';

const self = (computers: ReadonlyArray<Computer>) => ({
  model: { account: 'ada', grouping: null, connecting: false, writes: [] },
  props: { computers, plugins: LIST, stale: null, email: 'ada@kestack.test' },
  data: {
    doors: {
      value: [
        { plugin: 'todos', url: TODOS },
        { plugin: 'diary', url: null },
      ],
    },
  },
});

const kept = (by: 'app' | 'computer' | null) => ({
  value: {
    _tag: 'Success' as const,
    value: by === null ? [] : [{ by }],
  },
});

describe('groupingOf', () => {
  it('groups by app when this browser kept no choice for the Account', () => {
    expect(
      groupingOf({ model: { grouping: null }, data: { grouping: kept(null) } }),
    ).toBe('app');
  });

  it('waits for what this browser kept before grouping, so it never flips', () => {
    expect(groupingOf({ model: { grouping: null } })).toBeNull();
    expect(
      groupingOf({
        model: { grouping: null },
        data: { grouping: { value: { _tag: 'Pending' } } },
      }),
    ).toBeNull();
  });

  it('groups as this browser kept it for the Account', () => {
    expect(
      groupingOf({
        model: { grouping: null },
        data: { grouping: kept('computer') },
      }),
    ).toBe('computer');
  });

  it('groups as chosen now, before the choice is kept', () => {
    expect(
      groupingOf({
        model: { grouping: 'app' },
        data: { grouping: kept('computer') },
      }),
    ).toBe('app');
  });
});

describe('appGroupsOf', () => {
  it('lists every app on the list in order, with its page and the Computers it is on', () => {
    const groups = appGroupsOf(
      self([
        computer('mac', [plugin('todos', { title: 'My todos' })]),
        computer('box', [plugin('todos'), plugin('diary', { on: false })], {
          online: false,
        }),
      ]),
    );
    expect(
      groups.map(({ plugin, title, url }) => [plugin, title, url]),
    ).toEqual([
      ['todos', 'My todos', TODOS],
      ['diary', 'Diary', null],
    ]);
    expect(groups[0]?.places).toMatchObject([
      { id: 'mac', name: 'mac', tone: 'ready', stale: false, line: 'Ready' },
      {
        id: 'box',
        name: 'box',
        tone: 'ready',
        stale: true,
        line: 'Last known: Ready',
      },
    ]);
  });

  it('says in full why an app isn’t working on a Computer, and keeps it while that reloads', () => {
    const why = 'Install yt-dlp.\nInstall ffmpeg.';
    const broken = self([
      computer('mac', [plugin('todos', { status: { _tag: 'Failed', why } })]),
    ]);
    expect(appGroupsOf(broken)[0]?.places).toMatchObject([
      { tone: 'failed', line: 'Not working', why, busy: false },
    ]);
    const reload = {
      _tag: 'Reload' as const,
      computer: 'mac',
      plugin: 'todos',
    };
    const writes = [{ id: 'mac/todos', change: reload, failed: null }];
    expect(
      appGroupsOf({ ...broken, model: { ...broken.model, writes } })[0]?.places,
    ).toMatchObject([{ tone: 'busy', line: 'Reloading…', why, busy: true }]);
  });

  it('keeps an app no Computer has on, with no places', () => {
    const groups = appGroupsOf(
      self([computer('mac', [plugin('diary', { on: false })])]),
    );
    expect(groups.map(({ plugin, places }) => [plugin, places])).toEqual([
      ['todos', []],
      ['diary', []],
    ]);
  });

  it('has no groups while the list is empty', () => {
    expect(
      appGroupsOf({
        ...self([computer('mac', [])]),
        props: {
          computers: [computer('mac', [])],
          plugins: [],
          stale: null,
          email: 'ada@kestack.test',
        },
      }),
    ).toEqual([]);
  });
});
