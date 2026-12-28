import type { ReplicaResult } from '@kestack/replica-toolkit';
import { describe, expect, it } from 'vitest';
import {
  addableApps,
  appsOn,
  CONNECT,
  releaseOf,
  restartsLine,
  updateOf,
  waitingUpdates,
  yourApps,
} from '../shared/index.ts';
import type { Apps } from '../../../../replica/index.ts';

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

describe('an App stopped on its only Computer', () => {
  it('has no tab, and can be added again', () => {
    const ids = (apps: ReadonlyArray<{ readonly id: string }>) =>
      apps.map(({ id }) => id);
    expect(ids(yourApps(known))).toEqual(['todos']);
    expect(ids(appsOn(known, macbook))).toEqual(['todos']);
    expect(ids(addableApps(known, macbook))).toEqual(['notes']);
  });
});
