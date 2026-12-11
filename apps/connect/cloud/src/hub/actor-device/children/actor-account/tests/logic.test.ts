import { describe, expect, it } from 'vitest';
import { updates } from '../logic/index.ts';
import {
  codeOf,
  codesOf,
  type Computer,
  type ComputerPlugin,
  currentTabOf,
  doorPlansOf,
  listingOf,
  OFFLINE,
  planOf,
  pluginTabsOf,
  shownOf,
  tabKeysOf,
  tabPropsOf,
  titleOf,
  writesChosen,
  writesDismissed,
  writesEnded,
} from '../logic/shared/index.ts';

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

const listed = (computers: ReadonlyArray<Computer>) => ({
  _tag: 'Listed' as const,
  computers,
  plugins: LIST,
  stale: null,
});

type Result = Readonly<Record<string, unknown>>;

const success = (
  value: ReadonlyArray<object>,
  heard: { readonly stale?: boolean; readonly fetching?: boolean } = {},
): Result => ({
  _tag: 'Success',
  value,
  stale: heard.stale ?? false,
  fetching: heard.fetching ?? false,
  placeholder: false,
  at: 0,
});

const failure = (value: ReadonlyArray<object>): Result => ({
  _tag: 'Failure',
  value,
  error: { _tag: 'ReplicaFailure', message: 'Cloud is down.' },
  fetching: true,
  failures: 1,
});

const rows = (list: ReadonlyArray<object>) =>
  list.map((each, order) => ({ ...each, order }));

const account = (
  computers: ReadonlyArray<Computer>,
  tab: string | null = null,
  visited: ReadonlyArray<string> = [],
  given: {
    readonly computers?: Result;
    readonly plugins?: Result;
    readonly remembered?: string;
    readonly doors?: ReadonlyArray<string>;
    readonly online?: boolean;
  } = {},
) =>
  ({
    model: { id: 'ada', tab, visited },
    data: {
      computers: { value: given.computers ?? success(rows(computers)) },
      plugins: { value: given.plugins ?? success(rows(LIST)) },
      tab: {
        value: success(
          given.remembered === undefined
            ? []
            : [{ id: 'tab', tab: given.remembered }],
        ),
      },
      doors: { value: given.doors ?? [] },
      online: { value: given.online ?? true },
    },
  }) as never;

describe('shownOf', () => {
  it('reads a Ready app on an online Computer as ready', () => {
    expect(shownOf(plugin('todos'), true)).toMatchObject({
      tone: 'ready',
      line: 'Ready',
      ready: true,
    });
  });

  it('keeps the last tone of an app on an offline Computer, drawn stale', () => {
    expect(
      shownOf(plugin('todos', { status: { _tag: 'Failed', why: 'x' } }), false),
    ).toMatchObject({ tone: 'failed', stale: true, ready: false });
  });

  it('says an app is stopping until its Computer reports it stopped', () => {
    expect(shownOf(plugin('todos', { running: false }), true).line).toBe(
      'Stopping…',
    );
    expect(
      shownOf(
        plugin('todos', { running: false, status: { _tag: 'Stopped' } }),
        true,
      ).line,
    ).toBe('Stopped');
  });
});

describe('titleOf', () => {
  it('takes the title a Computer reports, else the name titled', () => {
    const computers = [computer('mac', [plugin('todos', { title: 'To-dos' })])];
    expect(titleOf(computers, 'todos')).toBe('To-dos');
    expect(titleOf(computers, 'diary')).toBe('Diary');
  });
});

describe('pluginTabsOf', () => {
  it('gives a tab to each app on the list that is on somewhere', () => {
    const tabs = pluginTabsOf(
      listed([
        computer('mac', [plugin('todos'), plugin('diary', { on: false })]),
      ]),
    );
    expect(tabs.map(({ id }) => id)).toEqual(['plugin:todos']);
  });

  it('is running when any Computer has it ready', () => {
    const [tab] = pluginTabsOf(
      listed([
        computer('mac', [plugin('todos')]),
        computer('mini', [
          plugin('todos', { status: { _tag: 'Failed', why: 'x' } }),
        ]),
      ]),
    );
    expect(tab).toMatchObject({ standing: 'running', badge: 'failed' });
  });

  it('is offline when every Computer with it is', () => {
    const [tab] = pluginTabsOf(
      listed([computer('mac', [plugin('todos')], { online: false })]),
    );
    expect(tab).toMatchObject({ standing: 'offline', badge: null });
  });

  it('opens what this device kept when it fails on some Computers and the rest are offline', () => {
    const failed = plugin('todos', { status: { _tag: 'Failed', why: 'x' } });
    const [both] = pluginTabsOf(
      listed([
        computer('mac', [failed]),
        computer('box', [plugin('todos')], { online: false }),
      ]),
    );
    expect(both).toMatchObject({ standing: 'offline', badge: 'failed' });
    const [only] = pluginTabsOf(listed([computer('mac', [failed])]));
    expect(only).toMatchObject({ standing: 'failed', badge: 'failed' });
  });

  it('is starting, with a busy badge, while it comes up', () => {
    const [tab] = pluginTabsOf(
      listed([
        computer('mac', [plugin('todos', { status: { _tag: 'Preparing' } })]),
      ]),
    );
    expect(tab).toMatchObject({ standing: 'starting', badge: 'busy' });
  });
});

describe('tabs', () => {
  const computers = [computer('mac', [plugin('todos'), plugin('diary')])];

  it('opens on Computers until a tab is chosen', () => {
    expect(currentTabOf(account(computers))).toBe('computers');
  });

  it('falls back to Computers when the chosen app has no tab', () => {
    expect(currentTabOf(account(computers, 'plugin:notes'))).toBe('computers');
  });

  it('keeps each app it has shown, and the one shown now', () => {
    expect(
      tabKeysOf(account(computers, 'plugin:diary', ['plugin:todos'])),
    ).toEqual(['plugin:todos', 'plugin:diary']);
  });

  it('opens on the tab this browser remembers until one is chosen', () => {
    const remembered = { remembered: 'plugin:diary' };
    expect(currentTabOf(account(computers, null, [], remembered))).toBe(
      'plugin:diary',
    );
    expect(currentTabOf(account(computers, 'settings', [], remembered))).toBe(
      'settings',
    );
  });

  it('hands a tab its title, standing and places', () => {
    expect(tabPropsOf(account(computers), 'plugin:todos')).toMatchObject({
      title: 'Todos',
      standing: 'running',
      places: [{ computer: 'mac', online: true, line: 'Ready' }],
    });
  });
});

describe('writes', () => {
  const stop = { _tag: 'Stop' as const, computer: 'mac', plugin: 'todos' };

  it('sends one change per target at a time', () => {
    const writes = writesChosen([], stop);
    expect(writes).toEqual([{ id: 'mac/todos', change: stop, failed: null }]);
    expect(writesChosen(writes ?? [], stop)).toBeNull();
  });

  it('forgets a change that landed, and keeps why one failed', () => {
    const writes = writesChosen([], stop) ?? [];
    expect(writesEnded(writes, 'mac/todos', null)).toEqual([]);
    const failed = writesEnded(writes, 'mac/todos', 'No.');
    expect(failed).toEqual([{ id: 'mac/todos', change: stop, failed: 'No.' }]);
    expect(writesChosen(failed, stop)).toHaveLength(1);
    expect(writesDismissed(failed, 'mac/todos')).toEqual([]);
  });
});

describe('listingOf', () => {
  const computers = [computer('mac', [plugin('todos')])];

  it('is loading while either list never synced here', () => {
    expect(
      listingOf(account(computers, null, [], { plugins: { _tag: 'Pending' } })),
    ).toEqual({ _tag: 'Loading' });
  });

  it('is unreachable when Cloud fails and nothing is kept', () => {
    expect(
      listingOf(
        account([], null, [], { computers: failure([]), plugins: failure([]) }),
      ),
    ).toEqual({ _tag: 'Unreachable', reason: 'Cloud is down.' });
  });

  it('keeps what it last heard when Cloud fails, every Computer offline', () => {
    const listing = listingOf(
      account(computers, null, [], { computers: failure(rows(computers)) }),
    );
    expect(listing).toMatchObject({ _tag: 'Listed', stale: 'Cloud is down.' });
    expect(listing._tag === 'Listed' && listing.computers[0]?.online).toBe(
      false,
    );
  });

  it('shows what it kept while offline, said once', () => {
    expect(
      listingOf(
        account(computers, null, [], {
          computers: success(rows(computers), { stale: true }),
          online: false,
        }),
      ),
    ).toMatchObject({ _tag: 'Listed', stale: OFFLINE });
  });

  it('is quiet while a kept list is being fetched again', () => {
    expect(
      listingOf(
        account(computers, null, [], {
          computers: success(rows(computers), { stale: true, fetching: true }),
        }),
      ),
    ).toMatchObject({ _tag: 'Listed', stale: null });
  });
});

describe('doorPlansOf', () => {
  const computers = [
    computer('mac', [plugin('todos'), plugin('diary')]),
    computer('mini', [plugin('todos', { on: false }), plugin('diary')]),
  ];
  const plans = (given: Parameters<typeof account>[3]) =>
    doorPlansOf(account(computers, null, [], given)).map((key) => planOf(key));

  it('keeps, on each door this account opened, the Computers it is on', () => {
    expect(plans({ doors: ['diary', 'todos'] })).toEqual([
      { plugin: 'diary', keep: ['mac', 'mini'] },
      { plugin: 'todos', keep: ['mac'] },
    ]);
  });

  it('keeps nothing on the door of an app no longer listed', () => {
    expect(plans({ doors: ['bookmarks'] })).toEqual([
      { plugin: 'bookmarks', keep: [] },
    ]);
  });

  it('plans nothing from a list that is not fresh, or while offline', () => {
    const doors = ['todos'];
    expect(
      plans({ doors, computers: success(rows(computers), { stale: true }) }),
    ).toEqual([]);
    expect(plans({ doors, computers: failure(rows(computers)) })).toEqual([]);
    expect(plans({ doors, online: false })).toEqual([]);
  });
});

describe('the code this device keeps', () => {
  it('is asked of each app with a tab, and again as the app runs', () => {
    const codes = (running: boolean) =>
      codesOf(
        account([computer('mac', [plugin('todos', { running })])], null),
      ).map((key) => codeOf(key));
    expect(codes(true)).toEqual([{ plugin: 'todos', running: true }]);
    expect(codes(false)).toEqual([{ plugin: 'todos', running: false }]);
  });

  it('says which apps are ready offline, as last checked', () => {
    const checked = (offline: ReadonlyArray<string>, kept: boolean) =>
      updates.CodeChecked!({ _tag: 'CodeChecked', plugin: 'todos', kept }, {
        model: { offline },
      } as never);
    expect(checked(['diary'], true)).toEqual({
      model: { offline: ['diary', 'todos'] },
    });
    expect(checked(['diary', 'todos'], false)).toEqual({
      model: { offline: ['diary'] },
    });
  });
});
