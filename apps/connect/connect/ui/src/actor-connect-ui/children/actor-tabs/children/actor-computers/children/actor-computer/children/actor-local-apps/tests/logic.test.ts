import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import { LocalApps } from '../index.ts';
import type { LocalAppsShape } from '../shape.ts';
import { appsHere, appsWaiting } from '../shared/index.ts';

type Self = InstanceOf<typeof LocalAppsShape>;

const habits = {
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'What you keep doing',
};

const folder = '/Users/ada/local-apps/habits';

const adds = { folder, app: habits };

const props = {
  isShown: true,
  connections: { connectServer: 'connect-1', computers: {} },
  computer: {
    computerId: 'ada-mini',
    name: 'Ada-Mini',
    status: {
      _tag: 'Online',
      address: 'https://ada-mini.test',
      key: 'one',
    },
    serverSha256: 'connect-1',
    problem: null,
    lastHeardAt: '2026-01-01T00:00:00.000Z',
    apps: [],
  },
} satisfies Self['props'];

type Made = Extract<
  Self['data']['made']['value'],
  { readonly _tag: 'Success' }
>['value']['made'];

const APP = {
  name: 'habits',
  path: folder,
  kind: {
    _tag: 'App',
    app: { ...habits, buildsWith: 'pnpm run build', output: 'dist' },
  },
} satisfies Made[number];

const seen = (
  made: Made,
  apps: Self['props']['computer']['apps'] = [],
): Pick<Self, 'data' | 'props'> => ({
  data: {
    made: {
      status: 'ready',
      value: {
        _tag: 'Success',
        value: { made },
        fetching: false,
        paused: false,
        hasOlder: false,
        loadingOlder: false,
        at: 0,
        stale: false,
      },
    },
  },
  props: { ...props, computer: { ...props.computer, apps } },
});

const added = (state: 'Running' | 'Stopped') => [
  { id: 'habits-local-x7k2', state, local: { ...habits, folder } },
];

describe('LocalApps', () => {
  it('looks through the folders, and passes on the App chosen', () => {
    const s = Story.start(LocalApps, { props });
    s.send({ _tag: 'FolderAsked' });
    expect(s.state).toEqual({ _tag: 'FindingFolder' });
    s.send({ _tag: 'FolderChosen', ...adds });
    expect(s.state).toEqual({ _tag: 'Still' });
    s.emitted({ _tag: 'Added', ...adds });
  });

  it('starts from the home folder each time it looks', () => {
    const s = Story.start(LocalApps, { props });
    s.send({ _tag: 'FolderAsked' });
    s.send({ _tag: 'FolderDismissed' });
    s.send({ _tag: 'FolderAsked' });
    expect(s.model.opened).toBe(2);
  });
});

describe('the list of Local Apps', () => {
  it('shows an App once: as added while it is, and else as not added', () => {
    const running = seen([APP], added('Running'));
    expect(appsHere(running).map(({ name }) => name)).toEqual(['Habits']);
    expect(appsWaiting(running, [])).toEqual([]);
    expect(appsHere(seen([APP]))).toEqual([]);
    expect(appsWaiting(seen([APP]), [])).toMatchObject([
      { name: 'Habits', line: 'Not added', verb: 'Add', adds },
    ]);
  });

  it('shows an App whose adding waits, once, and without another Add', () => {
    const adding = {
      about: 'its folder',
      computerId: props.computer.computerId,
      folder,
      name: 'Habits',
      icon: 'sprout',
    };
    expect(appsWaiting(seen([APP]), [adding])).toMatchObject([
      { name: 'Habits', line: 'Not added yet', adds: null },
    ]);
    expect(appsWaiting(seen([], added('Running')), [adding])).toEqual([]);
  });

  it('starts a stopped App again from the same folder', () => {
    const stopped = seen([APP], added('Stopped'));
    expect(appsHere(stopped)).toEqual([]);
    expect(appsWaiting(stopped, [])).toMatchObject([
      { name: 'Habits', line: 'Stopped', verb: 'Start', adds },
    ]);
  });

  it('says why a folder can’t be added', () => {
    const missing = 'Its package.json has no “icon”';
    const rows = appsWaiting(
      seen([
        { name: 'pulse', path: '/p', kind: { _tag: 'Unready', missing } },
        { name: 'empty', path: '/e', kind: { _tag: 'Plain' } },
      ]),
      [],
    );
    expect(rows).toMatchObject([
      { name: 'pulse', line: missing, adds: null },
      { name: 'empty', line: 'No App in it yet', adds: null },
    ]);
  });
});
