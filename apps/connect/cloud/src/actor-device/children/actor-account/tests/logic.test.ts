import { describe, expect, it } from 'vitest';
import {
  type Computer,
  computerRowsOf,
  confirmedBy,
  currentTabOf,
  nameProblemOf,
  pluginReleasesOf,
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
  instances: [],
  locals: [],
  ...overrides,
});

const ready = {
  plugin: 'todos',
  name: 'default',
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
    minConnect: '0.4.0',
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

  it('waits for the first report of a running Instance', () => {
    expect(shownOf({ ...ready, status: null }, true, null).line).toBe(
      'Waiting for its first report',
    );
  });
});

describe('pluginTabsOf', () => {
  it('gives an official Plugin one tab on any number of Computers', () => {
    const tabs = pluginTabsOf(
      connected([
        computer('a', 'Ada-MacBook', { instances: [ready] }),
        computer('b', 'Ada-Mac-mini', { instances: [ready] }),
      ]),
    );
    expect(tabs.map(({ id }) => id)).toEqual(['plugin:todos']);
    expect(tabs[0]?.places).toHaveLength(2);
  });

  it('names a Local Plugin by its Computer only when titles clash', () => {
    const notes = { name: 'notes', title: 'Notes', about: '', hash: '0' };
    const on = { ...ready, plugin: 'notes' };
    const tabs = pluginTabsOf(
      connected([
        computer('a', 'Ada-MacBook', { locals: [notes], instances: [on] }),
        computer('b', 'Ada-Mac-mini', { locals: [notes], instances: [on] }),
      ]),
    );
    expect(tabs.map(({ label }) => label)).toEqual([
      'Notes · Ada-MacBook',
      'Notes · Ada-Mac-mini',
    ]);
  });

  it('shows a tab at once for a Plugin being enabled', () => {
    const tabs = pluginTabsOf(
      connected(
        [computer('a', 'Ada-MacBook')],
        [
          {
            id: 'a/todos/default',
            change: {
              _tag: 'Add',
              computer: 'a',
              plugin: 'todos',
              name: 'default',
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
  it('keeps a Plugin with no Instance among those to enable', () => {
    const [row] = computerRowsOf(connected([computer('a', 'Ada-MacBook')]));
    expect(row?.enabled).toEqual([]);
    expect(row?.available.map(({ plugin }) => plugin)).toEqual(['todos']);
  });
});

describe('currentTabOf', () => {
  it('falls back to the first Plugin when the remembered tab is gone', () => {
    const state = connected([
      computer('a', 'Ada-MacBook', { instances: [ready] }),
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

  it('shows the App tab when it was the last one chosen', () => {
    const state = connected([
      computer('a', 'Ada-MacBook', { instances: [ready] }),
    ]);
    expect(
      currentTabOf({
        state,
        model: { id: 'ada', tab: 'app', settings: 'app', visited: [] },
      }),
    ).toBe('app');
  });
});

describe('pluginReleasesOf', () => {
  it('gives each Plugin in use its release: a short hash, its line and minConnect, or where a Local one lives', () => {
    const notes = {
      name: 'notes',
      title: 'Notes',
      about: '',
      hash: '9876543210fedcba',
    };
    expect(
      pluginReleasesOf(
        connected([
          computer('a', 'Ada-MacBook', {
            locals: [notes],
            instances: [ready, { ...ready, plugin: 'notes' }],
          }),
        ]),
      ),
    ).toEqual([
      {
        id: 'plugin:todos',
        plugin: 'todos',
        title: 'Todos',
        place: null,
        hash: 'abcdef0',
        line: 'Lists that sync',
        minConnect: '0.4.0',
      },
      {
        id: 'local:a:notes',
        plugin: 'notes',
        title: 'Notes',
        place: 'Ada-MacBook',
        hash: '9876543',
        line: null,
        minConnect: null,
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

describe('nameProblemOf', () => {
  it('accepts lowercase letters, digits and dashes', () => {
    expect(nameProblemOf('work-2', ['default'])).toBeNull();
  });

  it('refuses a taken name', () => {
    expect(nameProblemOf('default', ['default'])).toMatch(/already/);
  });

  it('refuses capitals and spaces', () => {
    expect(nameProblemOf('My Work', [])).toMatch(/lowercase/);
  });
});
