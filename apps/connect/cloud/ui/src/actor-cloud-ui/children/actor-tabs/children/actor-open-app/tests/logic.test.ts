import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../shared/index.ts';
import { fullScreenApp, OpenApp } from '../index.ts';
import {
  appComputers,
  filesKept,
  frameVersions,
  news,
} from '../shared/index.ts';

const online = (version: string): Connection => ({
  link: 'Online',
  seen: {
    apps: [{ id: 'todos', version, status: { _tag: 'Running', key: 'k 1' } }],
    leftBehind: [],
  },
});

const away: Connection = { link: 'Unreached', seen: null };

const computer = (computerId: string) => ({
  computerId,
  name: computerId,
  status: {
    _tag: 'Online' as const,
    address: `https://${computerId}.test`,
    key: 'one',
  },
  connectVersion: '0.0.2',
  launcherVersion: '0.0.1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [{ id: 'todos', state: 'Running' as const }],
});

const read = <A>(value: A) => ({
  status: 'ready' as const,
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

const wanted = {
  id: 'one',
  app: 'todos',
  computerId: 'ada-macbook',
  path: 'videos/a b.mp4',
  title: 'A video',
  askedAt: 1,
  forgotten: undefined,
};

type Seen = Parameters<typeof news>[0];

const seenWith = (
  connections: { readonly [id: string]: Connection },
  state: Seen['state'] = { _tag: 'Opening' },
  downloads: Seen['props']['downloads'] = [],
): Seen => ({
  state,
  props: {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections,
    downloads,
    app: {
      id: 'todos',
      name: 'Todos',
      icon: 'list-checks',
      version: '0.0.1',
    },
    isShown: true,
  },
  data: {
    computers: read({
      computers: [computer('ada-macbook'), computer('ada-mini')],
    }),
    releases: read({
      apps: [
        {
          id: 'todos',
          name: 'Todos',
          icon: 'list-checks',
          description: 'A list',
        },
      ],
      latest: { connect: '0.0.1', apps: { todos: '0.0.1' } },
      yours: { connect: '0.0.1', apps: { todos: '0.0.1' } },
    }),
    files: read([wanted]),
  },
});

const { props } = seenWith({});
const start = () => Story.start(OpenApp, { props });

const shown = (version: string, isFullScreen = false) =>
  ({ _tag: 'Shown', version, isFullScreen }) as const;

const failedOn = (version: string) =>
  ({ _tag: 'Failed', version, why: 'No UI' }) as const;

const address = 'https://ada-macbook.test/apps/todos/files/videos/a%20b.mp4';

const downloaded = (
  status: Seen['props']['downloads'][number]['status'],
  key = 'k%201',
) => [
  {
    id: 'file:ada:one',
    url: `${address}?key=${key}`,
    title: 'A video',
    status,
  },
];

const statusWith = (
  connection: Connection,
  downloads: Seen['props']['downloads'],
) =>
  filesKept(seenWith({ 'ada-macbook': connection }, undefined, downloads))[0]
    ?.status;

describe('OpenApp', () => {
  it('shows its frame, and hears when the App fills the screen', () => {
    const s = start();
    s.send({ _tag: 'FrameShown', version: '0.0.1' });
    expect(s.state).toEqual(shown('0.0.1'));
    s.send({ _tag: 'FullScreenSaid', isOn: true });
    expect(s.state).toEqual(shown('0.0.1', true));
    s.send({ _tag: 'FrameShown', version: '0.0.2' });
    expect(s.state).toEqual(shown('0.0.2'));
  });

  it('says why its frame failed, and tries again when asked', () => {
    const s = start();
    s.send({ _tag: 'FrameFailed', version: '0.0.1', why: 'No UI' });
    expect(s.state).toEqual(failedOn('0.0.1'));
    s.send({ _tag: 'TryAsked' });
    expect(s.state).toEqual({ _tag: 'Opening' });
  });

  it('keeps one frame while every Computer is away', () => {
    const seen = seenWith(
      { 'ada-macbook': away, 'ada-mini': away },
      shown('0.0.1'),
    );
    expect(frameVersions(seen)).toEqual(['0.0.1']);
    expect(news(seen)).toBeNull();
  });

  it('draws no frame of a version that failed, and tries a newer one', () => {
    expect(frameVersions(seenWith({}, failedOn('0.0.1')))).toEqual([]);
    expect(frameVersions(seenWith({}, failedOn('0.0.0')))).toEqual(['0.0.1']);
  });

  it('gives a server only for a Computer that is here and caught up', () => {
    expect(
      appComputers(
        seenWith({ 'ada-macbook': online('0.0.1'), 'ada-mini': away }),
      ),
    ).toEqual([
      {
        computerId: 'ada-macbook',
        name: 'ada-macbook',
        server: { url: 'https://ada-macbook.test/apps/todos', key: 'k 1' },
      },
      { computerId: 'ada-mini', name: 'ada-mini', server: null },
    ]);
    expect(
      appComputers(seenWith({ 'ada-macbook': online('0.0.0') }))[0]?.server,
    ).toBeNull();
  });

  it('says a file waits until its own Computer is here', () => {
    const running = downloaded({ _tag: 'Downloading', done: 1, total: 2 });
    expect(statusWith(online('0.0.1'), [])).toEqual({ _tag: 'Waiting' });
    expect(statusWith(away, running)).toEqual({ _tag: 'Waiting' });
    expect(statusWith(online('0.0.1'), running)).toEqual({
      _tag: 'Downloading',
      done: 1,
      total: 2,
    });
  });

  it('says nothing of a file it was asked to forget', () => {
    const seen = seenWith({ 'ada-macbook': online('0.0.1') });
    const files = read([{ ...wanted, forgotten: true }]);
    expect(filesKept({ ...seen, data: { ...seen.data, files } })).toEqual([]);
  });

  it('keeps a file playable while its Computer is away', () => {
    expect(statusWith(away, downloaded({ _tag: 'Done', size: 3 }, ''))).toEqual(
      { _tag: 'Kept', size: 3 },
    );
  });

  it('says a file failed only when the address of now refused it', () => {
    const refused = { _tag: 'Failed', why: 'HTTP 401' } as const;
    expect(statusWith(online('0.0.1'), downloaded(refused, 'old'))).toEqual({
      _tag: 'Waiting',
    });
    expect(statusWith(away, downloaded(refused))).toEqual({ _tag: 'Waiting' });
    expect(statusWith(online('0.0.1'), downloaded(refused))).toEqual(refused);
  });

  it('fills the screen only while its frame is on it', () => {
    expect(fullScreenApp(seenWith({}, shown('0.0.1', true)))).toBe('todos');
    expect(fullScreenApp(seenWith({}, shown('0.0.0', true)))).toBeNull();
    expect(fullScreenApp(seenWith({}, shown('0.0.1')))).toBeNull();
  });

  const hasNoFrameYet = ({
    running,
  }: {
    readonly running: ReadonlyArray<{ readonly name: string }>;
  }) => running.every(({ name }) => name !== 'frame');

  it('opens no frame before it knows a Computer, in random Stories', () =>
    Effect.runPromise(
      Story.check(OpenApp, { props }, { invariant: hasNoFrameYet, runs: 200 }),
    ));

  it('opens no frame before it knows a Computer, in every Story', () => {
    expect(
      Story.explore(OpenApp, { props }, { invariant: hasNoFrameYet, depth: 10 })
        .closed,
    ).toBe(true);
  });
});
