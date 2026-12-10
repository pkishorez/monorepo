import { describe, expect, it } from 'vitest';
import {
  type Computer,
  type ComputerPlugin,
  currentTabOf,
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
  { name: 'todos', source: 'github.com/a/b#todos', official: true },
  { name: 'diary', source: 'github.com/a/b#diary', official: false },
];

const listed = (computers: ReadonlyArray<Computer>) => ({
  _tag: 'Listed' as const,
  computers,
  plugins: LIST,
  stale: null,
});

const account = (
  computers: ReadonlyArray<Computer>,
  tab: string | null = null,
  visited: ReadonlyArray<string> = [],
) => ({ model: { id: 'ada', tab, visited }, state: listed(computers) });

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
