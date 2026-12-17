import { describe, expect, it } from 'vitest';
import type {
  Change,
  Computer,
  ComputerPlugin,
  Write,
} from '../../../logic/shared/index.ts';
import {
  addingOf,
  addRowsOf,
  computerRowsOf,
  needOf,
  openedOf,
  pickedOf,
  type Release,
  screenOf,
  summaryOf,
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
  version: '1.0.0',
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
  { name: 'local-diary', source: './local-diary', kind: 'local' as const },
];

const release = (name: string, version: string | null = '1.0.0'): Release => ({
  name,
  title: name.charAt(0).toUpperCase() + name.slice(1),
  about: `About ${name}.`,
  version,
  permissions: {},
});

const RELEASES = [release('todos'), release('notes')];

const self = (
  computers: ReadonlyArray<Computer>,
  given: {
    readonly writes?: ReadonlyArray<Write>;
    readonly picked?: string | null;
    readonly opened?: { readonly computer: string; readonly plugin: string };
    readonly adding?: string;
    readonly releases?: ReadonlyArray<Release> | null;
  } = {},
) => ({
  model: {
    account: 'ada',
    picked: given.picked ?? null,
    picking: false,
    connecting: false,
    opened: given.opened ?? null,
    adding: given.adding ?? null,
    asking: null,
    writes: given.writes ?? [],
  },
  props: { computers, plugins: LIST, stale: null, email: 'ada@kestack.test' },
  data: {
    releases: {
      value: given.releases === undefined ? RELEASES : given.releases,
    },
  },
});

const write = (change: Change, failed: string | null = null): Write => ({
  id:
    'computer' in change && 'plugin' in change
      ? `${change.computer}/${change.plugin}`
      : 'other',
  change,
  failed,
});

const appsOf = (...given: Parameters<typeof self>) =>
  computerRowsOf(self(...given))[0]?.apps ?? [];

describe('computerRowsOf', () => {
  it('says how a Computer stands: online, offline, outdated or on its way out', () => {
    const rows = computerRowsOf(
      self(
        [
          computer('mac', [plugin('todos')]),
          computer('box', [], { online: false, kind: 'linux' }),
          computer('old', [], { outdated: true }),
          computer('gone', []),
        ],
        {
          writes: [
            {
              id: 'gone#remove',
              change: { _tag: 'RemoveComputer', computer: 'gone' },
              failed: null,
            },
          ],
        },
      ),
    );
    expect(
      rows.map(({ id, tone, usable, kind, removing }) => [
        id,
        tone,
        usable,
        kind,
        removing,
      ]),
    ).toEqual([
      ['mac', 'ready', true, 'Mac', false],
      ['box', 'idle', false, 'Linux', false],
      ['old', 'failed', false, 'Mac', false],
      ['gone', 'busy', true, 'Mac', true],
    ]);
  });

  it('lists only the apps that are on a Computer, each with its line', () => {
    expect(
      appsOf([
        computer('mac', [
          plugin('todos'),
          plugin('notes', { on: false }),
          plugin('local-diary', { runner: 'docker' }),
        ]),
      ]).map(({ plugin: name, line, tone }) => [name, line, tone]),
    ).toEqual([
      ['todos', 'Ready', 'ready'],
      ['local-diary', 'Ready · Docker · Local', 'ready'],
    ]);
  });

  it('says an app is downloading while its Computer prepares it', () => {
    expect(
      appsOf([
        computer('mac', [plugin('todos', { status: { _tag: 'Preparing' } })]),
      ]),
    ).toMatchObject([{ line: 'Downloading…', tone: 'busy' }]);
  });

  it('keeps an official app Ready while a newer Version waits for the User to tap Update', () => {
    const behind = [computer('mac', [plugin('todos')])];
    const newer = { releases: [release('todos', '1.1.0')] };
    expect(appsOf(behind, newer)).toMatchObject([
      { line: 'Ready', tone: 'ready' },
    ]);
    expect(
      appsOf(
        [computer('mac', [plugin('todos', { update: 'It would break.' })])],
        newer,
      ),
    ).toMatchObject([{ line: 'Ready', update: 'It would break.' }]);
    expect(
      appsOf(
        [computer('mac', [plugin('todos', { running: false, status: null })])],
        newer,
      ),
    ).toMatchObject([{ line: 'Stopped' }]);
    expect(
      appsOf([computer('mac', [plugin('todos')], { online: false })], newer),
    ).toMatchObject([{ line: 'Last known: Ready', stale: true }]);
    expect(
      appsOf(
        [computer('mac', [plugin('local-diary', { version: 'local-abc' })])],
        { releases: [release('local-diary', '2.0.0')] },
      ),
    ).toMatchObject([{ line: 'Ready · Local' }]);
  });

  it('says an app added to an offline Computer starts when it is back', () => {
    expect(
      appsOf([
        computer('box', [plugin('todos', { status: null })], {
          online: false,
        }),
      ]),
    ).toMatchObject([
      { line: 'Starts when this Computer is back', tone: 'idle', stale: false },
    ]);
  });

  it('says in full why an app isn’t working, and keeps it while that reloads', () => {
    const why = 'Install yt-dlp.\nInstall ffmpeg.';
    const broken = [
      computer('mac', [plugin('todos', { status: { _tag: 'Failed', why } })]),
    ];
    expect(appsOf(broken)).toMatchObject([
      { tone: 'failed', line: 'Not working', why, busy: false },
    ]);
    expect(
      appsOf(broken, {
        writes: [write({ _tag: 'Reload', computer: 'mac', plugin: 'todos' })],
      }),
    ).toMatchObject([{ tone: 'busy', line: 'Reloading…', why, busy: true }]);
  });

  it('shows an app on its way off a Computer, and why it stayed', () => {
    const off = { _tag: 'TurnOff' as const, computer: 'mac', plugin: 'todos' };
    const on = [computer('mac', [plugin('todos')])];
    expect(appsOf(on, { writes: [write(off)] })).toMatchObject([
      { line: 'Removing…', removing: true, busy: true },
    ]);
    expect(appsOf(on, { writes: [write(off, 'No.')] })).toMatchObject([
      {
        line: 'Ready',
        removing: false,
        failure: { attempt: 'Couldn’t remove it.', reason: 'No.' },
      },
    ]);
  });
});

describe('pickedOf', () => {
  it('is the picked Computer, none once it is gone, and always the only one', () => {
    const computers = [computer('mac', []), computer('box', [])];
    expect(pickedOf(self(computers, { picked: 'box' }))?.id).toBe('box');
    expect(pickedOf(self(computers))).toBeNull();
    expect(pickedOf(self(computers, { picked: 'gone' }))).toBeNull();
    expect(pickedOf(self([computer('mac', [])]))?.id).toBe('mac');
    expect(pickedOf(self([computer('mac', [])], { picked: 'gone' }))?.id).toBe(
      'mac',
    );
    expect(pickedOf(self([]))).toBeNull();
  });
});

describe('summaryOf', () => {
  it('counts the Computers online, once there is more than one', () => {
    const rows = (...online: ReadonlyArray<boolean>) =>
      computerRowsOf(
        self(online.map((up, at) => computer(`c${at}`, [], { online: up }))),
      );
    expect(summaryOf(rows(true, false, true))).toBe('2 of 3 online');
    expect(summaryOf(rows(false, false))).toBe('0 of 2 online');
    expect(summaryOf(rows(true))).toBeNull();
    expect(summaryOf(rows())).toBeNull();
  });
});

describe('screenOf', () => {
  it('shows nothing, every Computer, or the one picked, each with whether an app can be added', () => {
    const computers = [
      computer('mac', [plugin('todos'), plugin('notes')]),
      computer('box', [plugin('todos')]),
    ];
    expect(screenOf(self([]))).toEqual({ _tag: 'None' });
    const all = screenOf(self(computers));
    expect(
      all._tag === 'All' &&
        all.sections.map(({ computer: each, addable }) => [each.id, addable]),
    ).toEqual([
      ['mac', false],
      ['box', true],
    ]);
    const one = screenOf(self(computers, { picked: 'box' }));
    expect(one._tag === 'One' && [one.computer.id, one.addable]).toEqual([
      'box',
      true,
    ]);
    expect(screenOf(self(computers, { releases: null }))).toMatchObject({
      sections: [{ addable: false }, { addable: false }],
    });
  });
});

describe('addRowsOf', () => {
  const install = {
    _tag: 'Install' as const,
    computer: 'mac',
    plugin: 'notes',
    runner: 'process' as const,
  };

  it('offers the official apps that are not on the Computer', () => {
    const one = self([
      computer('mac', [plugin('todos')]),
      computer('box', [plugin('todos', { on: false })]),
    ]);
    expect(addRowsOf(one, 'mac')).toEqual([
      {
        plugin: 'notes',
        title: 'Notes',
        about: 'About notes.',
        adding: false,
        failure: null,
      },
    ]);
    expect(addRowsOf(one, 'box')?.map(({ plugin: name }) => name)).toEqual([
      'todos',
      'notes',
    ]);
  });

  it('knows nothing to offer until Cloud has said what it offers', () => {
    expect(
      addRowsOf(self([computer('mac', [])], { releases: null }), 'mac'),
    ).toBeNull();
    expect(
      addRowsOf(self([computer('mac', [])], { releases: [] }), 'mac'),
    ).toEqual([]);
  });

  it('shows an app being added, and why Cloud refused it', () => {
    const computers = [computer('mac', [plugin('todos')])];
    expect(
      addRowsOf(self(computers, { writes: [write(install)] }), 'mac'),
    ).toMatchObject([{ plugin: 'notes', adding: true, failure: null }]);
    expect(
      addRowsOf(self(computers, { writes: [write(install, 'No.')] }), 'mac'),
    ).toMatchObject([
      {
        adding: false,
        failure: {
          attempt: 'Couldn’t add it.',
          reason: 'No.',
          change: install,
        },
      },
    ]);
  });
});

describe('needOf', () => {
  const need = (
    plugins: ReadonlyArray<ComputerPlugin>,
    overrides: Partial<Computer> = {},
    writes: ReadonlyArray<Write> = [],
  ) => {
    const [row] = computerRowsOf(
      self([computer('mac', plugins, overrides)], { writes }),
    );
    return row === undefined ? null : needOf(row);
  };
  const broken = plugin('notes', {
    status: { _tag: 'Failed', why: 'No key.' },
  });
  const held = plugin('todos', { update: 'It would break.' });
  const behind = (required: boolean) => ({
    behind: {
      cli: '0.9.0',
      plugins: [],
      required,
      requiredPlugins: [],
    },
  });

  it('says nothing while everything runs', () => {
    expect(need([plugin('todos')])).toBeNull();
    expect(
      need([plugin('todos', { running: false, status: null })]),
    ).toBeNull();
  });

  it('says the worst thing first, and only that', () => {
    expect(need([held, broken], { outdated: true })?.act._tag).toBe(
      'OpenComputer',
    );
    expect(need([held, broken], behind(true))).toMatchObject({
      tone: 'failed',
      act: { _tag: 'Update' },
    });
    expect(need([held, broken], behind(false))).toEqual({
      tone: 'failed',
      line: 'Notes isn’t working',
      act: { _tag: 'OpenApp', plugin: 'notes' },
    });
    expect(need([held], behind(false))).toMatchObject({
      line: 'An update is ready',
      act: { _tag: 'Update' },
    });
    expect(need([held])).toEqual({
      tone: 'idle',
      line: 'Todos has an update on hold',
      act: { _tag: 'OpenApp', plugin: 'todos' },
    });
  });

  it('says a change Cloud refused, and no update to a Computer that is away', () => {
    const stop = { _tag: 'Stop' as const, computer: 'mac', plugin: 'todos' };
    expect(need([plugin('todos')], {}, [write(stop, 'No.')])).toMatchObject({
      line: 'Todos: Couldn’t stop it.',
      act: { _tag: 'OpenApp', plugin: 'todos' },
    });
    expect(
      need([plugin('todos')], { online: false, ...behind(false) }),
    ).toBeNull();
  });
});

describe('openedOf and addingOf', () => {
  const computers = [computer('mac', [plugin('todos')])];

  it('is the app whose actions show, and none once it is gone', () => {
    const opened = { computer: 'mac', plugin: 'todos' };
    expect(openedOf(self(computers, { opened }))?.app.plugin).toBe('todos');
    expect(openedOf(self([computer('mac', [])], { opened }))).toBeNull();
    expect(openedOf(self(computers))).toBeNull();
  });

  it('is the Computer an app is added to, with what it can add', () => {
    const adding = addingOf(self(computers, { adding: 'mac' }));
    expect(adding?.computer.id).toBe('mac');
    expect(adding?.rows.map(({ plugin: name }) => name)).toEqual(['notes']);
    expect(addingOf(self(computers, { adding: 'gone' }))).toBeNull();
    expect(addingOf(self(computers))).toBeNull();
  });
});
