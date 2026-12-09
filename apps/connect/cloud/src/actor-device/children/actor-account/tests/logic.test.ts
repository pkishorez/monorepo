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
  yoursOf,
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

const collection = [
  {
    name: 'todos',
    title: 'Todos',
    about: 'Things to do.',
    hash: 'abcdef0123456789',
    line: 'Lists that sync',
    minCli: '0.4.0',
    owner: null,
  },
];

const notes = {
  name: 'notes',
  title: 'Notes',
  about: 'Notes of my own.',
  hash: '0123456789abcdef',
  line: '',
  minCli: '',
  owner: '0a1b2c3d4e',
};

const connected = (
  computers: ReadonlyArray<Computer>,
  writes: ReadonlyArray<Write> = [],
  more: ReadonlyArray<typeof notes> = [],
) => ({
  _tag: 'Connected' as const,
  computers,
  collection: [...collection, ...more],
  writes,
  stale: null,
});

const deleting = (phase: Write['phase']): Write => ({
  id: '#delete/notes',
  change: { _tag: 'Delete', plugin: 'notes' },
  phase,
  reason: phase === 'failed' ? 'Cloud is down.' : null,
  seen: 0,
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

  it('gives one of Yours a tab with its owner, and none once it is deleted', () => {
    const on = { ...ready, plugin: 'notes' };
    const at = [computer('a', 'Ada-MacBook', { plugins: [on] })];
    expect(
      pluginTabsOf(connected(at, [], [notes])).map(({ id, owner }) => ({
        id,
        owner,
      })),
    ).toEqual([{ id: 'plugin:notes', owner: '0a1b2c3d4e' }]);
    expect(pluginTabsOf(connected(at, [deleting('sent')], [notes]))).toEqual(
      [],
    );
  });
});

describe('computerRowsOf', () => {
  it('keeps a Plugin that is off among those to turn on', () => {
    const [row] = computerRowsOf(connected([computer('a', 'Ada-MacBook')]));
    expect(row?.enabled).toEqual([]);
    expect(row?.official.map(({ plugin }) => plugin)).toEqual(['todos']);
  });

  it('groups the Collection into Official and Yours', () => {
    const [row] = computerRowsOf(
      connected([computer('a', 'Ada-MacBook')], [], [notes]),
    );
    expect(row?.official.map(({ plugin }) => plugin)).toEqual(['todos']);
    expect(row?.yours.map(({ plugin }) => plugin)).toEqual(['notes']);
  });
});

describe('yoursOf', () => {
  it('lists only the Plugins of Yours', () => {
    expect(
      yoursOf(connected([computer('a', 'Ada-MacBook')], [], [notes])),
    ).toEqual([
      {
        plugin: 'notes',
        title: 'Notes',
        about: 'Notes of my own.',
        deleting: false,
        failure: null,
      },
    ]);
  });

  it('dims one being deleted, and hides it once Cloud took the delete', () => {
    const at = [computer('a', 'Ada-MacBook')];
    expect(
      yoursOf(connected(at, [deleting('pending')], [notes]))[0]?.deleting,
    ).toBe(true);
    expect(yoursOf(connected(at, [deleting('sent')], [notes]))).toEqual([]);
  });

  it('keeps one whose delete failed, with why', () => {
    const [row] = yoursOf(
      connected([computer('a', 'Ada-MacBook')], [deleting('failed')], [notes]),
    );
    expect(row?.deleting).toBe(false);
    expect(row?.failure?.reason).toBe('Cloud is down.');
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
      confirmedBy(
        { _tag: 'Rename', computer: 'a', displayName: null },
        [computer('a', 'Ada-MacBook')],
        collection,
      ),
    ).toBe(true);
  });

  it('confirms a delete once the Collection no longer has it among Yours', () => {
    const change = { _tag: 'Delete', plugin: 'notes' } as const;
    expect(confirmedBy(change, [], [...collection, notes])).toBe(false);
    expect(confirmedBy(change, [], collection)).toBe(true);
  });
});
