import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../../../shared/index.ts';
import { Computer } from '../index.ts';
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

const props = {
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
  connections: connected(),
  computer,
  updates: [],
  at: { _tag: 'Computers' as const },
  isAlone: true,
};

const start = (connections = props.connections) =>
  Story.start(Computer, { props: { ...props, connections } });

const problem = { why: 'pnpm run build failed (1)', lines: ['Expected }'] };

const said = (seen: Partial<AppSeen>, link?: Connection['link']) => {
  const state = appState(connected(seen, link), computer, HABITS);
  return state && [state.line, state.isWrong];
};

describe('Computer', () => {
  it('looks through its folders, and passes on the App chosen', () => {
    const s = start();
    s.send({ _tag: 'FolderAsked' });
    expect(s.state).toEqual({ _tag: 'FindingFolder' });
    const { folder, ...app } = info;
    s.send({ _tag: 'FolderChosen', folder, app });
    expect(s.state).toEqual({ _tag: 'Still' });
    s.emitted({ _tag: 'LocalAppAdded', folder, app });
  });

  it('starts from its home folder each time it looks', () => {
    const s = start();
    s.send({ _tag: 'FolderAsked' });
    s.send({ _tag: 'FolderDismissed' });
    s.send({ _tag: 'FolderAsked' });
    expect(s.model.opened).toBe(2);
  });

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

  it('looks through folders only once asked, in Stories of 3 steps, as what it asks of Cloud grows without end', () => {
    Story.explore(
      Computer,
      { props },
      {
        depth: 3,
        states: 40_000,
        invariant: ({ state, model }) =>
          state._tag === 'Still' || model.opened > 0,
      },
    );
  });
});

describe('the line under a Local App', () => {
  it.each([
    [{}, ['Local', false]],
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

  it('is only “Local” while its Computer is away', () => {
    expect(said({ local: { ...local, problem } }, 'Unreached')).toEqual([
      'Local',
      false,
    ]);
  });
});
