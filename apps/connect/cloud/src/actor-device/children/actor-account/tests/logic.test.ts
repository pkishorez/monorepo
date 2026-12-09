import { describe, expect, it } from 'vitest';
import {
  type Computer,
  computerRowsOf,
  confirmedBy,
  currentTabOf,
  pluginVersionsOf,
  pluginTabsOf,
  shownOf,
  standingOf,
  type Write,
} from '../logic/shared/index.ts';

const computer = (
  id: string,
  name: string,
  overrides: Partial<Computer> = {},
): Computer => ({
  id,
  name,
  reported: name,
  online: true,
  lastSeen: 0,
  outdated: false,
  plugins: [],
  ...overrides,
});

const ready = {
  plugin: 'todos',
  runner: 'process' as const,
  running: true,
  status: { _tag: 'Ready' as const },
};

const catalog = [
  {
    name: 'todos',
    title: 'Todos',
    about: 'Things to do.',
    hash: 'abcdef0123456789',
    line: 'Lists that sync',
    minCli: '0.4.0',
  },
];

const connected = (
  computers: ReadonlyArray<Computer>,
  writes: ReadonlyArray<Write> = [],
) => ({
  _tag: 'Connected' as const,
  computers,
  catalog,
  writes,
  stale: null,
});

describe('shownOf', () => {
  it('says a pending change before anything reported', () => {
    expect(shownOf(ready, true, 'stop')).toMatchObject({
      tone: 'busy',
      line: 'Stopping…',
    });
  });

  it('keeps the last report of an offline Computer, faded', () => {
    expect(shownOf(ready, false, null)).toMatchObject({
      stale: true,
      ready: false,
    });
  });

  it('waits for the first report of a running Plugin', () => {
    expect(shownOf({ ...ready, status: null }, true, null).line).toBe(
      'Waiting for its first report',
    );
  });
});

describe('pluginTabsOf', () => {
  it('gives an official Plugin one tab on any number of Computers', () => {
    const tabs = pluginTabsOf(
      connected([
        computer('a', 'Ada-MacBook', { plugins: [ready] }),
        computer('b', 'Ada-Mac-mini', { plugins: [ready] }),
      ]),
    );
    expect(tabs.map(({ id }) => id)).toEqual(['plugin:todos']);
    expect(tabs[0]?.places).toHaveLength(2);
  });

  it('shows a tab at once for a Plugin being turned on', () => {
    const tabs = pluginTabsOf(
      connected(
        [computer('a', 'Ada-MacBook')],
        [
          {
            id: 'a/todos',
            change: {
              _tag: 'TurnOn',
              computer: 'a',
              plugin: 'todos',
              runner: 'process',
            },
            phase: 'pending',
            reason: null,
            seen: 0,
          },
        ],
      ),
    );
    expect(tabs.map(({ id, badge }) => `${id} ${badge}`)).toEqual([
      'plugin:todos busy',
    ]);
    expect(tabs[0] && standingOf(tabs[0])).toBe('starting');
  });
});

describe('computerRowsOf', () => {
  it('keeps a Plugin that is off among those to turn on', () => {
    const [row] = computerRowsOf(connected([computer('a', 'Ada-MacBook')]));
    expect(row?.enabled).toEqual([]);
    expect(row?.available.map(({ plugin }) => plugin)).toEqual(['todos']);
  });
});

describe('currentTabOf', () => {
  it('falls back to the first Plugin when the remembered tab is gone', () => {
    const state = connected([
      computer('a', 'Ada-MacBook', { plugins: [ready] }),
    ]);
    expect(
      currentTabOf({
        state,
        model: {
          id: 'ada',
          tab: 'plugin:gone',
          settings: 'computers',
          visited: [],
        },
      }),
    ).toBe('plugin:todos');
  });

  it('shows Computers when no Plugin is in use', () => {
    const state = connected([computer('a', 'Ada-MacBook')]);
    expect(
      currentTabOf({
        state,
        model: { id: 'ada', tab: null, settings: 'computers', visited: [] },
      }),
    ).toBe('computers');
  });

  it('shows the Hub tab when it was the last one chosen', () => {
    const state = connected([
      computer('a', 'Ada-MacBook', { plugins: [ready] }),
    ]);
    expect(
      currentTabOf({
        state,
        model: { id: 'ada', tab: 'hub', settings: 'hub', visited: [] },
      }),
    ).toBe('hub');
  });
});

describe('pluginVersionsOf', () => {
  it('gives each Plugin in use its Version: a short hash, its line and Minimum CLI', () => {
    expect(
      pluginVersionsOf(
        connected([computer('a', 'Ada-MacBook', { plugins: [ready] })]),
      ),
    ).toEqual([
      {
        id: 'plugin:todos',
        plugin: 'todos',
        title: 'Todos',
        hash: 'abcdef0',
        line: 'Lists that sync',
        minCli: '0.4.0',
      },
    ]);
  });
});

describe('confirmedBy', () => {
  it('confirms a rename back to the name the Computer reports', () => {
    expect(
      confirmedBy({ _tag: 'Rename', computer: 'a', displayName: null }, [
        computer('a', 'Ada-MacBook'),
      ]),
    ).toBe(true);
  });
});
