import type { ReplicaResult } from '@kestack/replica-toolkit';
import { describe, expect, it } from 'vitest';
import {
  addableApps,
  appsOn,
  CONNECT,
  connectUpdateLine,
  releaseOf,
  restartsLine,
  updateOf,
  waitingUpdates,
  yourApps,
} from '../shared/index.ts';
import type { Apps } from '../../../../replica/index.ts';
import type { Connections } from '../../../shared/index.ts';

const app = (id: string, name: string) => ({
  id,
  name,
  icon: 'check',
  description: name,
  serverSha256: `${id}-server`,
  ui: { url: `https://cloud.test/${id}`, sha256: `${id}-ui` },
});

const todos = app('todos', 'Todos');
const notes = app('notes', 'Notes');

const read = <A>(value: A) => ({
  value: {
    _tag: 'Success' as const,
    value,
    fetching: false,
    stale: false,
    paused: false,
    hasOlder: false,
    loadingOlder: false,
    at: 0,
  },
});

const macbook = {
  computerId: 'ada-macbook',
  name: 'Ada-MacBook',
  status: { _tag: 'Stopped' as const },
  serverSha256: null,
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [
    { id: 'todos', state: 'Running' as const, local: null },
    { id: 'notes', state: 'Stopped' as const, local: null },
  ],
};

const known = {
  data: {
    computers: read({ computers: [macbook] }),
    apps: read({
      now: [
        { ...todos, update: { restarts: ['Todos'] } },
        { ...notes, update: { restarts: [] } },
      ],
      afterUpdate: [],
    }),
    news: read({
      update: { changed: ['Connect'], restarts: ['Connect', 'Todos'] },
    }),
  },
};

const still = {
  ...known,
  state: { _tag: 'Still' as const },
  model: { notUpdated: null },
};

const NOBODY = { connectServer: 'connect-1', computers: {} };

const waits = { isUpdating: false, problem: null };

describe('an update that waits', () => {
  it('is of one App alone, or of Connect alone', () => {
    const updates = waitingUpdates(still);
    expect(updateOf(updates, 'todos')).toEqual({
      restarts: ['Todos'],
      ...waits,
    });
    expect(updateOf(updates, CONNECT)).toEqual({
      restarts: ['Connect', 'Todos'],
      ...waits,
    });
  });

  it('is not said of an App that runs nowhere', () => {
    expect(updateOf(waitingUpdates(still), 'notes')).toBeNull();
  });

  it('is still said while it is on its way, and the others wait', () => {
    const updates = waitingUpdates({
      ...still,
      data: { ...known.data, apps: read({ now: [todos], afterUpdate: [] }) },
      state: {
        _tag: 'Updating',
        started: [{ which: 'todos', restarts: ['Todos'] }],
      },
    });
    expect(updateOf(updates, 'todos')?.isUpdating).toBe(true);
    expect(updateOf(updates, CONNECT)?.isUpdating).toBe(false);
  });

  it('says why it failed only where it was asked for', () => {
    const updates = waitingUpdates({
      ...still,
      model: { notUpdated: { which: 'todos', why: 'No answer' } },
    });
    expect(updateOf(updates, 'todos')?.problem).toBe('No answer');
    expect(updateOf(updates, CONNECT)?.problem).toBeNull();
  });

  it('says what restarts', () => {
    expect(restartsLine({ restarts: ['Connect', 'Todos'], ...waits })).toBe(
      'Connect and Todos will restart.',
    );
    expect(restartsLine({ restarts: [], ...waits })).toBe('Nothing restarts.');
  });

  it('says that Computers are away only when Connect restarts', () => {
    const isAway = (restarts: ReadonlyArray<string>) =>
      connectUpdateLine({ restarts, ...waits }).includes('away');
    expect(isAway(['Connect', 'Todos'])).toBe(true);
    expect(isAway(['Todos'])).toBe(false);
  });
});

describe('how an App stands', () => {
  const RELEASED = '2026-01-05T09:00:00.000Z';
  const apps = read({
    now: [{ ...todos, releasedAt: RELEASED }],
    afterUpdate: [],
  });
  const standing = (value: ReplicaResult<Apps, { readonly message: string }>) =>
    releaseOf(
      { data: { ...known.data, apps: { value } } },
      NOBODY,
      [],
      'todos',
    );

  it('is when it was released, with nothing to update', () => {
    expect(standing(apps.value)).toEqual({
      update: null,
      releasedAt: RELEASED,
      check: { isChecking: false, problem: null },
    });
  });

  it('is being checked while Cloud is asked, and keeps what it knew', () => {
    expect(standing({ ...apps.value, fetching: true })).toMatchObject({
      releasedAt: RELEASED,
      check: { isChecking: true },
    });
  });

  it('is not known once Cloud could not be asked', () => {
    expect(
      standing({
        ...apps.value,
        _tag: 'Failure',
        error: { message: 'Cloud can’t be reached' },
        failures: 1,
      }),
    ).toMatchObject({ check: { problem: 'Cloud can’t be reached' } });
  });

  it('is Connect’s own for Connect', () => {
    expect(
      releaseOf(
        {
          data: {
            ...known.data,
            news: read({ update: null, releasedAt: RELEASED }),
          },
        },
        NOBODY,
        [],
        CONNECT,
      ),
    ).toMatchObject({ update: null, releasedAt: RELEASED });
  });
});

const online = {
  ...macbook,
  status: {
    _tag: 'Online' as const,
    address: 'https://ada-macbook.test',
    key: 'k',
  },
  serverSha256: 'connect-1',
  apps: [
    {
      id: 'habits-local-1',
      state: 'Running' as const,
      local: {
        id: 'habits-local-1',
        name: 'Habits',
        icon: 'sprout',
        description: 'One good thing a day',
        folder: '/Users/ada/habits',
      },
    },
  ],
};
const crashed: Connections = {
  connectServer: 'connect-1',
  computers: {
    'ada-macbook': {
      link: 'Online',
      seen: {
        apps: [
          {
            id: 'habits-local-1',
            serverSha256: 'server-1',
            status: { _tag: 'Crashed', why: 'Error: no table' },
            local: {
              folder: '/Users/ada/habits',
              current: null,
              buildsWith: null,
              building: null,
              problem: null,
              history: [],
            },
          },
        ],
        leftBehind: [],
      },
    },
  },
};
const AWAY: Connections = {
  connectServer: 'connect-1',
  computers: { 'ada-macbook': { link: 'Unreached', seen: null } },
};
const standing = (connections: Connections) =>
  releaseOf(
    { data: { ...known.data, computers: read({ computers: [online] }) } },
    connections,
    [],
    'habits-local-1',
  ).local;

describe('how a Local App stands', () => {
  it('says why it crashed, on a Computer that is here', () => {
    expect(standing(crashed)).toMatchObject({
      name: 'Habits',
      computer: 'Ada-MacBook',
      away: null,
      crash: 'Error: no table',
    });
  });

  it('says its Computer is away once nothing reaches it', () => {
    expect(standing(AWAY)).toMatchObject({
      away: 'Ada-MacBook is away',
      crash: null,
    });
  });
});

describe('a Local App on a Computer that can’t be asked now', () => {
  const building = (connectServer: string, link: 'Connecting' | 'Unreached') =>
    standing({
      connectServer,
      computers: {
        'ada-macbook': {
          link,
          seen: {
            apps: crashed.computers['ada-macbook']!.seen!.apps.map((app) => ({
              ...app,
              local: app.local && {
                ...app.local,
                building: { startedAt: 1, lines: [] },
              },
            })),
            leftBehind: [],
          },
        },
      },
    });

  it('says so, and no longer says that it builds', () => {
    expect(building('connect-1', 'Unreached')).toMatchObject({
      away: 'Ada-MacBook is away',
      building: null,
    });
    expect(building('connect-1', 'Connecting')).toMatchObject({
      away: 'Connecting to Ada-MacBook',
      building: null,
    });
    expect(building('connect-2', 'Connecting')).toMatchObject({
      away: 'Ada-MacBook is waiting to update',
      building: null,
    });
  });
});

describe('an App stopped on its only Computer', () => {
  it('has no tab, and can be added again', () => {
    const ids = (apps: ReadonlyArray<{ readonly id: string }>) =>
      apps.map(({ id }) => id);
    expect(ids(yourApps(known))).toEqual(['todos']);
    expect(ids(appsOn(known, macbook))).toEqual(['todos']);
    expect(ids(addableApps(known, macbook))).toEqual(['notes']);
  });
});
