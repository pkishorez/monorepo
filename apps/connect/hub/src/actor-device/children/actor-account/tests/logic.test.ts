import { describe, expect, it } from 'vitest';
import {
  attentionKeyOf,
  type Computer,
  type ComputerPlugin,
  currentTabOf,
  listingOf,
  OFFLINE,
  phonePlansOf,
  planOf,
  pluginTabsOf,
  shownOf,
  tabKeysOf,
  tabPropsOf,
  titleOf,
  unreadOf,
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
  version: null,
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
  { name: 'todos', source: 'the official todos', kind: 'official' as const },
  { name: 'diary', source: 'github.com/a/b#diary', kind: 'other' as const },
];

const listed = (computers: ReadonlyArray<Computer>) => ({
  _tag: 'Listed' as const,
  computers,
  plugins: LIST,
  stale: null,
});

type Result = Readonly<Record<string, unknown>>;

const success = (
  value: object | null,
  heard: { readonly stale?: boolean; readonly fetching?: boolean } = {},
): Result => ({
  _tag: 'Success',
  value,
  stale: heard.stale ?? false,
  fetching: heard.fetching ?? false,
  placeholder: false,
  at: 0,
});

const failure = (value: object | null): Result => ({
  _tag: 'Failure',
  value,
  error: { _tag: 'ReplicaFailure', message: 'Cloud is down.' },
  fetching: true,
  failures: 1,
});

const kept = (computers: ReadonlyArray<Computer>) => ({
  computers,
  plugins: LIST,
});

const account = (
  computers: ReadonlyArray<Computer>,
  tab: string | null = null,
  visited: ReadonlyArray<string> = [],
  given: {
    readonly listing?: Result;
    readonly remembered?: string;
    readonly tab?: Result;
    readonly doors?: ReadonlyArray<string>;
    readonly online?: boolean;
    readonly chats?: ReadonlyArray<{
      readonly plugin: string;
      readonly link: string;
    }>;
  } = {},
) =>
  ({
    model: {
      id: 'ada',
      tab,
      visited,
      attention: [],
      seen: [],
      handed: [],
      chats: given.chats ?? [],
    },
    data: {
      listing: { value: given.listing ?? success(kept(computers)) },
      tab: {
        value:
          given.tab ??
          success(
            given.remembered === undefined
              ? null
              : { id: 'tab', tab: given.remembered },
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

  it('hands a tab the Chat it was opened at, and no Chat before that', () => {
    expect(tabPropsOf(account(computers), 'plugin:todos').chat).toBeNull();
    const linked = account(computers, null, [], {
      chats: [{ plugin: 'todos', link: 'mac:c1' }],
    });
    expect(tabPropsOf(linked, 'plugin:todos').chat).toBe('mac:c1');
  });

  it('counts a Chat that needs the User as unread until its tab is opened', () => {
    const waiting = {
      plugin: 'todos',
      computer: 'mac',
      chat: 'c1',
      why: 'waiting' as const,
      at: 1,
    };
    expect(unreadOf({ attention: [waiting], seen: [] }, 'todos')).toEqual([
      waiting,
    ]);
    expect(
      unreadOf(
        { attention: [waiting], seen: [attentionKeyOf(waiting)] },
        'todos',
      ),
    ).toEqual([]);
    expect(unreadOf({ attention: [waiting], seen: [] }, 'notes')).toEqual([]);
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

  it('is loading while the list never synced here', () => {
    expect(
      listingOf(account(computers, null, [], { listing: { _tag: 'Pending' } })),
    ).toEqual({ _tag: 'Loading' });
  });

  it('is loading until the remembered tab is read, so another never shows first', () => {
    expect(
      listingOf(account(computers, null, [], { tab: { _tag: 'Pending' } })),
    ).toEqual({ _tag: 'Loading' });
  });

  it('is unreachable when Cloud fails and nothing is kept', () => {
    expect(
      listingOf(account([], null, [], { listing: failure(null) })),
    ).toEqual({ _tag: 'Unreachable', reason: 'Cloud is down.' });
  });

  it('keeps what it last heard when Cloud fails, every Computer offline', () => {
    const listing = listingOf(
      account(computers, null, [], { listing: failure(kept(computers)) }),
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
          listing: success(kept(computers), { stale: true }),
          online: false,
        }),
      ),
    ).toMatchObject({ _tag: 'Listed', stale: OFFLINE });
  });

  it('says this browser is offline, not how Cloud failed before that', () => {
    expect(
      listingOf(
        account(computers, null, [], {
          listing: failure(kept(computers)),
          online: false,
        }),
      ),
    ).toMatchObject({ _tag: 'Listed', stale: OFFLINE });
  });

  it('is quiet while a kept list is being fetched again', () => {
    expect(
      listingOf(
        account(computers, null, [], {
          listing: success(kept(computers), { stale: true, fetching: true }),
        }),
      ),
    ).toMatchObject({ _tag: 'Listed', stale: null });
  });
});

describe('phonePlansOf', () => {
  const computers = [
    computer('mac', [plugin('todos'), plugin('diary')]),
    computer('mini', [plugin('todos', { on: false }), plugin('diary')]),
  ];
  const plans = (given: Parameters<typeof account>[3]) =>
    phonePlansOf(account(computers, null, [], given)).map((key) => planOf(key));

  it('keeps, for each listed app, the Computers it is on', () => {
    expect(plans({})).toEqual([
      { plugin: 'todos', keep: ['mac'] },
      { plugin: 'diary', keep: ['mac', 'mini'] },
    ]);
  });

  it('plans nothing from a list that is not fresh, or while offline', () => {
    expect(
      plans({ listing: success(kept(computers), { stale: true }) }),
    ).toEqual([]);
    expect(plans({ listing: failure(kept(computers)) })).toEqual([]);
    expect(plans({ online: false })).toEqual([]);
  });
});
