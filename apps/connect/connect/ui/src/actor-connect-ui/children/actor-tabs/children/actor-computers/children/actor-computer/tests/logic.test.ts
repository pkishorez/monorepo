import { describe, expect, it } from 'vitest';
import type { Connection } from '../../../../../../../shared/index.ts';
import { agentShown, appShown, appState } from '../shared/index.ts';

const HABITS = 'habits-local-x7k2';

const info = {
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'What you keep doing',
  folder: '/Users/ada/local-apps/habits',
};

const computer = {
  computerId: 'ada-mini',
  name: 'Ada-Mini',
  status: {
    _tag: 'Online' as const,
    address: 'https://ada-mini.test',
    key: 'one',
  },
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [{ id: HABITS, state: 'Running' as const, local: info }],
};

type AppSeen = NonNullable<Connection['seen']>['apps'][number];

const local = {
  folder: info.folder,
  buildsWith: 'pnpm run build',
  current: { serverSha256: 'server-1', uiSha256: 'ui-1', builtAt: 1 },
  building: null,
  problem: null,
  history: [],
} satisfies AppSeen['local'];

const connected = (
  seen: Partial<AppSeen> = {},
  link: Connection['link'] = 'Online',
) => ({
  connectServer: 'connect-1',
  computers: {
    'ada-mini': {
      link,
      seen: {
        apps: [
          {
            id: HABITS,
            serverSha256: 'server-1',
            status: { _tag: 'Running' as const, key: 'k' },
            local,
            ...seen,
          },
        ],
        leftBehind: [],
      },
    },
  },
});

const problem = { why: 'pnpm run build failed (1)', lines: ['Expected }'] };

const said = (seen: Partial<AppSeen>, link?: Connection['link']) => {
  const state = appState(connected(seen, link), computer, HABITS);
  return state && [state.line, state.isWrong];
};

describe('Computer', () => {
  it('shows the settings of an App or an agent only when they are of this Computer', () => {
    const at = { _tag: 'AppSettings' as const, app: HABITS };
    const here = { ...at, computerId: 'ada-mini' };
    const elsewhere = { ...at, computerId: 'other' };
    const agent = { _tag: 'Agent' as const, agent: 'claude' };
    expect(appShown({ props: { computer, at: here } })).toEqual([HABITS]);
    expect(appShown({ props: { computer, at: elsewhere } })).toEqual([]);
    expect(
      agentShown({
        props: { computer, at: { ...agent, computerId: 'ada-mini' } },
      }),
    ).toBe('claude');
    expect(
      agentShown({
        props: { computer, at: { ...agent, computerId: 'other' } },
      }),
    ).toBeNull();
  });
});

describe('the line under an App of Connect', () => {
  const official = {
    ...computer,
    apps: [{ id: 'todos', state: 'Running' as const, local: null }],
  };

  it.each([
    [{ _tag: 'Downloading' }, 'Downloading…', null],
    [
      { _tag: 'NotDownloaded', why: 'No internet' },
      'Download failed',
      'No internet',
    ],
    [{ _tag: 'Updating', key: 'k', problem: null }, 'Updating…', null],
    [
      { _tag: 'Updating', key: 'k', problem: 'No internet' },
      'Update failed',
      'No internet',
    ],
    [{ _tag: 'Crashed', why: 'Oh no' }, 'Crashed', 'Oh no'],
  ] as ReadonlyArray<[AppSeen['status'], string, string | null]>)(
    'of %j',
    (status, line, why) => {
      expect(
        appState(
          connected({ id: 'todos', status, local: null }),
          official,
          'todos',
        ),
      ).toMatchObject({ line, why, isWrong: why !== null });
    },
  );
});

describe('the line under a Local App', () => {
  it.each([
    [{}, ['Running', false]],
    [{ local: { ...local, problem } }, ['Build failed', true]],
    [
      {
        status: { _tag: 'NotBuilt' },
        local: { ...local, current: null, problem },
      },
      ['Build failed', true],
    ],
    [
      { status: { _tag: 'NotBuilt' }, local: { ...local, current: null } },
      ['Not built', false],
    ],
    [
      { local: { ...local, building: { startedAt: 1, lines: [] } } },
      ['Building', false],
    ],
    [{ status: { _tag: 'Crashed', why: 'Oh no' } }, ['Crashed', true]],
  ] as ReadonlyArray<[Partial<AppSeen>, [string, boolean]]>)(
    'of %j',
    (seen, line) => {
      expect(said(seen)).toEqual(line);
    },
  );

  it('says nothing while its Computer is away', () => {
    expect(said({ local: { ...local, problem } }, 'Unreached')).toBeNull();
  });
});
