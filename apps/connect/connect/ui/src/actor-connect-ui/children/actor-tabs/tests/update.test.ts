import { describe, expect, it } from 'vitest';
import {
  addableApps,
  appsOn,
  appUpdate,
  isConnectNew,
  updateLine,
  waitingUpdate,
  yourApps,
} from '../shared/index.ts';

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
    { id: 'todos', state: 'Running' as const },
    { id: 'notes', state: 'Stopped' as const },
  ],
};

const known = {
  data: {
    computers: read({ computers: [macbook] }),
    apps: read({ now: [todos, notes], afterUpdate: [] }),
  },
};

const waiting = (...changed: ReadonlyArray<string>) => ({
  changed,
  restarts: ['Todos'],
  isUpdating: false,
  problem: null,
});

describe('an update that waits', () => {
  it('is news in the tab of the App that changed', () => {
    expect(appUpdate(waiting('Todos'), todos)).toEqual({
      restarts: ['Todos'],
      isUpdating: false,
      problem: null,
    });
    expect(appUpdate(waiting('Connect'), todos)).toBeNull();
    expect(isConnectNew(known, waiting('Todos'))).toBe(false);
  });

  it('is news in the Computers tab for what has no tab of its own', () => {
    expect(isConnectNew(known, waiting('Todos', 'Connect'))).toBe(true);
    expect(isConnectNew(known, waiting('Notes'))).toBe(true);
    expect(isConnectNew(known, null)).toBe(false);
  });

  it('says what is new and what restarts', () => {
    expect(updateLine(waiting('Connect', 'Todos'))).toBe(
      'New: Connect and Todos. Todos will restart.',
    );
    expect(updateLine({ ...waiting('Todos'), restarts: [] })).toBe(
      'New: Todos. Nothing restarts.',
    );
  });

  it('is still said while it is on its way', () => {
    const update = { changed: ['Todos'], restarts: [] };
    expect(
      waitingUpdate({
        ...known,
        state: { _tag: 'Updating', update },
        model: { notUpdated: null },
      }),
    ).toEqual({ ...update, isUpdating: true, problem: null });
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
