import type { SessionKind } from '@kestack/devtools-kabuki/devtools';
import { describe, expect, it } from 'vitest';
import { appsIn, sidebarTree } from '../shared/index.js';

const session = (
  name: string,
  app: string,
  leftAt: number | null = null,
  status: 'Connected' | 'Reconnecting' = 'Connected',
) => ({
  name,
  app,
  kind: 'Page' as SessionKind,
  isOnFakes: false,
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: null,
  connectedAt: 0,
  status,
  leftAt,
});

const read = (sessions: ReadonlyArray<ReturnType<typeof session>>) => ({
  _tag: 'Success' as const,
  value: { sessions },
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
});

const down = {
  _tag: 'Failure' as const,
  error: { _tag: 'ReplicaSyncError' as const, message: 'down' },
  value: null,
  fetching: false,
  failures: 1,
};

describe('appsIn', () => {
  it('groups the Kabuki Sessions by app, in the order of the apps’ names, each with its status', () => {
    expect(
      appsIn(
        read([
          session('swift-raven', 'shop'),
          session('calm-otter', 'hybrid'),
          session('quiet-fox', 'shop', 1, 'Reconnecting'),
        ]),
      ),
    ).toEqual([
      {
        app: 'hybrid',
        kind: 'Page',
        sessions: [
          {
            name: 'calm-otter',
            title: 'calm-otter',
            status: 'Connected',
            path: '/',
          },
        ],
      },
      {
        app: 'shop',
        kind: 'Page',
        sessions: [
          {
            name: 'swift-raven',
            title: 'swift-raven',
            status: 'Connected',
            path: '/',
          },
          {
            name: 'quiet-fox',
            title: 'quiet-fox',
            status: 'Reconnecting',
            path: '/',
          },
        ],
      },
    ]);
  });

  it('lists each app’s Sessions oldest first, so one that opens never moves the rest, with its page’s path', () => {
    const late = {
      ...session('quiet-fox', 'shop'),
      connectedAt: 2,
      url: 'http://localhost:5173/notes?x=1',
    };
    const early = { ...session('swift-raven', 'shop'), connectedAt: 1 };
    expect(appsIn(read([late, early]))[0]?.sessions).toEqual([
      {
        name: 'swift-raven',
        title: 'swift-raven',
        status: 'Connected',
        path: '/',
      },
      {
        name: 'quiet-fox',
        title: 'quiet-fox',
        status: 'Connected',
        path: '/notes?x=1',
      },
    ]);
  });

  it('lists none before DevTools answers, or when it cannot be reached', () => {
    expect(appsIn({ _tag: 'Pending' })).toEqual([]);
    expect(appsIn(down)).toEqual([]);
  });
});

describe('sidebarTree', () => {
  const sessions = read([
    session('swift-raven', 'shop'),
    session('calm-otter', 'hybrid'),
  ]);
  const kept = (folded: ReadonlyArray<string>) => ({
    ...read([]),
    value: [{ name: 'sidebar-folded-apps', value: folded }],
  });

  it('opens every app until one is folded, and marks the Session shown', () => {
    expect(
      sidebarTree(
        { data: { sessions: { value: sessions } } },
        'swift-raven',
      ).map(({ app, open, holdsCurrent }) => ({ app, open, holdsCurrent })),
    ).toEqual([
      { app: 'hybrid', open: true, holdsCurrent: false },
      { app: 'shop', open: true, holdsCurrent: true },
    ]);
  });

  it('says that an app is a program', () => {
    const [launcher] = sidebarTree(
      {
        data: {
          sessions: {
            value: read([
              { ...session('launcher.main.shop', 'launcher'), kind: 'Program' },
            ]),
          },
        },
      },
      null,
    );
    expect(launcher).toMatchObject({
      kind: 'Program',
      label: 'launcher, program, 1 open',
      sessions: [{ name: 'launcher.main.shop', title: 'main.shop' }],
    });
  });

  it('keeps a folded app folded, from what this device kept', () => {
    const tree = sidebarTree(
      {
        data: {
          sessions: { value: sessions },
          preferences: { value: kept(['shop']) },
        },
      },
      null,
    );
    expect(tree.map(({ open }) => open)).toEqual([true, false]);
    expect(tree[1]?.label).toBe('shop, 1 open');
  });
});
