import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../shared/index.ts';
import { fullScreenApp, App } from '../index.ts';
import {
  appComputers,
  appUi,
  buildAt,
  failure,
  failureTitle,
  filesKept,
  frameFiles,
  isConnecting,
  isFrameShown,
  isUnbuilt,
  localReport,
  releaseSeen,
} from '../shared/index.ts';

const online = (serverSha256: string): Connection => ({
  link: 'Online',
  seen: {
    apps: [
      {
        id: 'todos',
        serverSha256,
        status: { _tag: 'Running', key: 'k 1' },
        local: null,
      },
    ],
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
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [{ id: 'todos', state: 'Running' as const, local: null }],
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

const todos = {
  id: 'todos',
  name: 'Todos',
  icon: 'list-checks',
  description: 'A list',
  serverSha256: 'server-1',
  ui: { url: 'https://cloud.test/ui-1', sha256: 'ui-1' },
};

type Seen = Parameters<typeof frameFiles>[0];
type Local = NonNullable<Seen['props']['release']['local']>;

const seenWith = (
  computers: { readonly [id: string]: Connection },
  state: Seen['state'] = { _tag: 'Opening' },
  downloads: Seen['props']['downloads'] = [],
): Seen => ({
  state,
  props: {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections: { connectServer: 'connect-1', computers },
    downloads,
    app: {
      id: todos.id,
      name: todos.name,
      icon: todos.icon,
      description: todos.description,
      released: { serverSha256: todos.serverSha256, ui: todos.ui },
    },
    isShown: true,
    thing: null,
    release: { update: null },
  },
  data: {
    computers: read({
      computers: [computer('ada-macbook'), computer('ada-mini')],
    }),
    apps: read({ now: [todos], afterUpdate: [] }),
    files: read([wanted]),
  },
});

const { props } = seenWith({});
const start = () => Story.start(App, { props });

const shown = (sha256: string, isFullScreen = false) =>
  ({ _tag: 'Shown', sha256, isFullScreen }) as const;

const failedOn = (
  sha256: string,
  what: 'NotDownloaded' | 'Crashed' | 'NotShown' = 'NotShown',
) => ({ _tag: 'Failed', sha256, what, why: 'No UI' }) as const;

const address = 'https://ada-macbook.test/apps/todos/files/videos/a%20b.mp4';

const downloaded = (
  status: Seen['props']['downloads'][number]['status'],
  key = 'k%201',
) => [
  {
    id: 'account/ada/file/one',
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

describe('App', () => {
  it('shows its frame, and hears when the App fills the screen', () => {
    const s = start();
    s.send({ _tag: 'FrameShown', sha256: 'ui-1' });
    expect(s.state).toEqual(shown('ui-1'));
    s.send({ _tag: 'FullScreenSaid', isOn: true });
    expect(s.state).toEqual(shown('ui-1', true));
    s.send({ _tag: 'FrameShown', sha256: 'ui-2' });
    expect(s.state).toEqual(shown('ui-2'));
  });

  it('keeps one frame while every Computer is away', () => {
    const seen = seenWith(
      { 'ada-macbook': away, 'ada-mini': away },
      shown('ui-1'),
    );
    expect(frameFiles(seen)).toEqual(['ui-1']);
    expect(failure(seen)).toBeNull();
  });

  it('draws no frame of a file that failed, and tries another one', () => {
    expect(frameFiles(seenWith({}, failedOn('ui-1')))).toEqual([]);
    expect(frameFiles(seenWith({}, failedOn('ui-0')))).toEqual(['ui-1']);
  });

  it('says why its frame failed, until there is another one', () => {
    expect(failure(seenWith({}, failedOn('ui-1')))?.why).toBe('No UI');
    expect(failure(seenWith({}, failedOn('ui-0')))).toBeNull();
  });

  it('says it failed when it crashes while it is open', () => {
    const s = start();
    s.send({ _tag: 'FrameShown', sha256: 'ui-1' });
    s.send({
      _tag: 'FrameFailed',
      sha256: 'ui-1',
      what: 'Crashed',
      why: 'No UI',
    });
    expect(s.state).toEqual(failedOn('ui-1', 'Crashed'));
  });

  it.each([
    ['NotDownloaded', 'Couldn’t download Todos'],
    ['Crashed', 'Todos crashed'],
    ['NotShown', 'Couldn’t show Todos'],
  ] as const)('tells apart what failed: %s', (what, title) => {
    expect(failureTitle(failedOn('ui-1', what), 'Todos')).toBe(title);
  });

  it('offers a Reload when a Local App crashed, and only then', () => {
    const local: Local = {
      name: 'Habits',
      computer: 'Ada-MacBook',
      folder: '/Users/ada/habits',
      buildsWith: null,
      away: null,
      building: null,
      problem: null,
      crash: null,
      history: [],
    };
    const report = (what: 'Crashed' | 'NotDownloaded', isLocal = true) => {
      const seen = seenWith({}, failedOn('ui-1', what));
      return localReport({
        ...seen,
        model: { notBuilt: null },
        props: {
          ...seen.props,
          release: isLocal ? { update: null, local } : { update: null },
        },
      });
    };
    expect(report('Crashed')).toMatchObject({ crash: 'No UI', isBuilt: true });
    expect(report('NotDownloaded')).toBeNull();
    expect(report('Crashed', false)).toBeNull();
  });

  it('asks for the update its App asked for', () => {
    const s = start();
    s.send({ _tag: 'UpdateAsked' });
    s.emitted({ _tag: 'UpdateAsked' });
  });

  it('says which thing its App shows, and that it shows none', () => {
    const thing = { collection: 'Todos', id: 'milk', computerId: 'ada-mini' };
    const shows = { _tag: 'ThingShown', thing } as const;
    const showsNone = { _tag: 'ThingShown', thing: null } as const;
    start().send(shows).emitted(shows);
    start().send(showsNone).emitted(showsNone);
  });

  it('asks Cloud again when its App checks for updates', () => {
    const s = start();
    s.send({ _tag: 'CheckAsked' });
    expect(s.running.map(({ kind, name }) => `${kind} ${name}`)).toContain(
      'command apps.refresh',
    );
  });

  it('gives a server only for a Computer that is here and caught up', () => {
    expect(
      appComputers(
        seenWith({ 'ada-macbook': online('server-1'), 'ada-mini': away }),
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
      appComputers(seenWith({ 'ada-macbook': online('server-0') }))[0]?.server,
    ).toBeNull();
  });

  it('says a file waits until its own Computer is here', () => {
    const running = downloaded({ _tag: 'Downloading', done: 1, total: 2 });
    expect(statusWith(online('server-1'), [])).toEqual({ _tag: 'Waiting' });
    expect(statusWith(away, running)).toEqual({ _tag: 'Waiting' });
    expect(statusWith(online('server-1'), running)).toEqual({
      _tag: 'Downloading',
      done: 1,
      total: 2,
    });
  });

  it('says nothing of a file it was asked to forget', () => {
    const seen = seenWith({ 'ada-macbook': online('server-1') });
    const files = read([{ ...wanted, forgotten: true }]);
    expect(filesKept({ ...seen, data: { ...seen.data, files } })).toEqual([]);
  });

  it('says a file failed only when the address of now refused it', () => {
    const refused = { _tag: 'Failed', why: 'HTTP 401' } as const;
    expect(statusWith(online('server-1'), downloaded(refused, 'old'))).toEqual({
      _tag: 'Waiting',
    });
    expect(statusWith(away, downloaded(refused))).toEqual({ _tag: 'Waiting' });
    expect(statusWith(online('server-1'), downloaded(refused))).toEqual(
      refused,
    );
  });

  it('fills the screen only while its frame is on it', () => {
    expect(fullScreenApp(seenWith({}, shown('ui-1', true)))).toBe('todos');
    expect(fullScreenApp(seenWith({}, shown('ui-0', true)))).toBeNull();
    expect(fullScreenApp(seenWith({}, shown('ui-1')))).toBeNull();
  });

  it('says it is opening until the frame it is on is shown', () => {
    expect(isFrameShown(seenWith({}))).toBe(false);
    expect(isFrameShown(seenWith({}, shown('ui-0')))).toBe(false);
    expect(isFrameShown(seenWith({}, shown('ui-1')))).toBe(true);
  });

  const LOCAL = {
    folder: '/Users/ada/local-apps/habits',
    buildsWith: null,
    building: null,
    problem: null,
    history: [],
  };

  const localOn = (uiSha256: string | null, link: Connection) => {
    const seen = seenWith({
      'ada-macbook': {
        link: link.link,
        seen: {
          apps: [
            {
              id: 'todos',
              serverSha256: 'server-9',
              status: { _tag: 'Running', key: 'k 1' },
              local: {
                ...LOCAL,
                current:
                  uiSha256 === null
                    ? null
                    : { serverSha256: 'server-9', uiSha256, builtAt: 1 },
              },
            },
          ],
          leftBehind: [],
        },
      },
    });
    return {
      ...seen,
      props: { ...seen.props, app: { ...seen.props.app, released: null } },
    };
  };

  it('has the screens of a Local App from its Computer, for whatever build runs', () => {
    const seen = localOn('ui-9', online('server-9'));
    expect(frameFiles(seen)).toEqual(['ui-9']);
    expect(appUi(seen)?.url).toBe(
      'https://ada-macbook.test/local-apps/todos/ui-9.mjs',
    );
    expect(appComputers(seen)[0]?.server).toEqual({
      url: 'https://ada-macbook.test/apps/todos',
      key: 'k 1',
    });
  });

  it('has no frame for a Local App that was never built', () => {
    const seen = localOn(null, online('server-9'));
    expect(frameFiles(seen)).toEqual([]);
    expect(isUnbuilt(seen)).toBe(true);
  });

  it('keeps the frame of a Local App whose Computer is away', () => {
    expect(frameFiles(localOn('ui-9', away))).toEqual(['ui-9']);
  });

  it('builds a Local App again, instead of asking for an update', () => {
    const local = {
      ...props,
      release: {
        update: null,
        local: {
          ...LOCAL,
          name: 'Habits',
          computer: 'Ada-MacBook',
          away: null,
          crash: null,
        },
      },
    };
    const s = Story.start(App, { props: local });
    const problem = (now: Partial<Local> = {}) =>
      releaseSeen({
        model: s.model,
        props: {
          ...local,
          release: { update: null, local: { ...local.release.local, ...now } },
        },
      }).local?.problem;
    s.send({ _tag: 'UpdateAsked' });
    s.send({
      _tag: 'BuildAnswered',
      notBuilt: { why: 'Connect didn’t answer', lastBuiltAt: null },
    });
    expect(problem()).toEqual({
      why: 'Connect didn’t answer',
      lines: [],
    });
    expect(problem({ building: { startedAt: 1, lines: [] } })).toBeNull();
    const built = {
      at: 2,
      tookMillis: 1,
      restartMillis: null,
      size: 1,
      hasFailed: false,
    };
    expect(problem({ history: [built] })).toBeNull();
    s.send({ _tag: 'BuildAnswered', notBuilt: null });
    expect(problem()).toBeNull();
  });

  it('asks only a Computer on this Connect to build', () => {
    const here = localOn('ui-9', online('server-9'));
    expect(buildAt(here)).toMatchObject({ app: 'todos', key: 'one' });
    expect(buildAt(localOn('ui-9', away))).toBeNull();
    const { connections } = here.props;
    const other = { ...connections, connectServer: 'connect-2' };
    expect(
      buildAt({ ...here, props: { ...here.props, connections: other } }),
    ).toBeNull();
  });

  it('waits for a Computer it is still connecting to', () => {
    expect(isConnecting(seenWith({}))).toBe(true);
    expect(
      isConnecting(seenWith({ 'ada-macbook': away, 'ada-mini': away })),
    ).toBe(false);
  });

  const hasNoFrameYet = ({
    running,
  }: {
    readonly running: ReadonlyArray<{ readonly name: string }>;
  }) => running.every(({ name }) => name !== 'frame');

  it('opens no frame before it knows a Computer, in Stories of 5 steps, as how often it asks Cloud grows without end', () => {
    Story.explore(App, { props }, { invariant: hasNoFrameYet, depth: 5 });
  });
});
