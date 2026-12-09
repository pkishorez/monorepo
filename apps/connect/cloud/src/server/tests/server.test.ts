import { createHash } from 'node:crypto';
import { Effect, Layer, Stream } from 'effect';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import { FetchHttpClient } from 'effect/http';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeGuard } from '@kestack/auth-toolkit/fake';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  versionedClient,
  type VersionGap,
} from '@kestack/rpc-toolkit/rpc/version-gap';
import { RegistryClient } from '@kestack/connect-registry';
import { cloudRegistry, memoryBucket } from '@kestack/connect-registry/bucket';
import { CloudClient } from '../../client/index.js';
import {
  HEARTBEAT_PATH,
  HeartbeatApi,
  type Report,
  VERSION_HEADER,
} from '@kestack/connect/heartbeat';
import {
  computerTag,
  pluginKey,
  REACH_PATH,
  ReachApi,
} from '@kestack/connect-plugin/page';
import { APP_PATH } from '../rpc/app/contract/index.js';
import { cloudTable, serveOver } from '../index.js';

const SITE = 'https://code.test';
const ORIGINS = ['https://*.test'];
const CLOUD = 'https://connect.test';
const AUTH_INFO = { url: 'https://auth.test' };
const MIN_CONNECT = '0.0.9';

const CODE = {
  hash: 'a'.repeat(64),
  url: 'https://files.test/code',
  minConnect: '0.0.6',
};
const NOTES = {
  hash: 'b'.repeat(64),
  url: 'https://files.test/notes',
  minConnect: '0.1.0',
};
const CODE_FILES = { 'ui.mjs': 'e'.repeat(64), 'server.mjs': 'f'.repeat(64) };
const CATALOG = {
  code: {
    ...CODE,
    line: 'Sessions in a folder',
    enabledByDefault: true,
    about: 'Writes code.',
    mcp: true,
    title: 'Code',
    uses: '*' as const,
    files: CODE_FILES,
  },
  notes: { ...NOTES, enabledByDefault: false, about: 'Notes.', mcp: false },
};

const running = (
  plugin: string,
  release: typeof CODE,
  name = 'default',
  runner: 'process' | 'docker' = 'process',
) => ({ plugin, name, runner, running: true, release });

const encoder = new TextEncoder();
const sha256 = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');
const SERVER = encoder.encode('export {};\n');
const MANIFEST = encoder.encode(
  JSON.stringify({
    name: 'code',
    about: 'Writes code.',
    mcp: true,
    minConnect: '0.0.6',
    files: { 'server.mjs': sha256(SERVER) },
  }),
);
const PACKAGE = sha256(MANIFEST);
const SERVER_PATH = `/registry/packages/${PACKAGE}/server.mjs`;
const packages = memoryBucket();

const driver = makeNodeSQLite({ path: ':memory:' });

beforeAll(() =>
  Effect.runPromise(
    Effect.gen(function* () {
      yield* SQLite.bind(cloudTable, { database: driver, mode: 'persistent' })
        .setup;
      const registry = cloudRegistry(packages);
      const code = yield* registry.publish({
        'plugin.json': MANIFEST,
        'server.mjs': SERVER,
      });
      yield* registry.writeIndex([code.listing]);
    }),
  ),
);

let users = 0;
const signIn = (name: string) => {
  const id = `${name}-${++users}`;
  return {
    id,
    principal: {
      kind: 'session',
      user: { id, name, email: `${id}@demo.test` },
      session: { id: `s-${id}` },
    } as unknown as Principal,
  };
};

const anotherSignIn = (user: ReturnType<typeof signIn>, n: number) => ({
  ...user,
  principal: {
    ...user.principal,
    session: { id: `s-${user.id}-${n}` },
  } as unknown as Principal,
});

const answerAs = (
  principal: Principal | null,
  options: { readonly minConnect?: string } = { minConnect: MIN_CONNECT },
) =>
  serveOver({
    guard: fakeGuard.rpc({ as: principal }),
    authInfo: AUTH_INFO,
    origins: ORIGINS,
    driver,
    catalog: CATALOG,
    packages,
    ...options,
  });

type Both = CloudClient['Service'] &
  RpcClient.FromGroup<
    typeof HeartbeatApi,
    RpcClientError.RpcClientError | VersionGap
  >;

const callOn = <A, E>(
  answer: (request: Request) => Promise<Response>,
  program: (cloud: Both) => Effect.Effect<A, E>,
  options: { readonly origin?: string; readonly version?: string } = {},
) => {
  const { origin, version = MIN_CONNECT } = options;
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    if (origin !== undefined) request.headers.set('origin', origin);
    return answer(request);
  };
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const app = yield* CloudClient;
        const protocol = yield* Layer.build(
          client(HeartbeatApi, {
            url: `${CLOUD}${HEARTBEAT_PATH}`,
            headers: { [VERSION_HEADER]: version },
          }),
        );
        const heartbeat = yield* Effect.provideContext(
          versionedClient(HeartbeatApi),
          protocol,
        );
        return yield* program({ ...app, ...heartbeat });
      }),
    ).pipe(
      Effect.provide(CloudClient.layer(CLOUD)),
      Effect.provideService(
        FetchHttpClient.Fetch,
        fetch as typeof globalThis.fetch,
      ),
    ),
  );
};

const as = <A, E>(
  user: { readonly principal: Principal } | null,
  program: (cloud: Both) => Effect.Effect<A, E>,
  origin?: string,
) =>
  callOn(
    answerAs(user?.principal ?? null),
    program,
    origin === undefined ? {} : { origin },
  );

const reportOf = (id: string, name = 'laptop'): Report => ({
  id,
  name,
  key: `key-${id}`,
  version: MIN_CONNECT,
  statuses: {},
  url: `https://${id}.tunnel.test`,
  locals: [],
});

const instancesBy = (m: Both, report: Report) =>
  Effect.map(m.Report(report), ({ instances }) => instances);

const instancesListed = (user: { readonly principal: Principal }) =>
  as(user, (m) => m.List()).then((all) =>
    all.map(({ instances }) =>
      instances.map(
        ({ plugin, name, running }) =>
          `${plugin}/${name}${running ? '' : ' stopped'}`,
      ),
    ),
  );

describe('a Report', () => {
  it('records a first Report, answers the default Instances, and lists it', async () => {
    const ada = signIn('ada');
    const before = Date.now();
    expect(await as(ada, (m) => instancesBy(m, reportOf('m1')))).toEqual([
      running('code', CODE),
    ]);
    const [first] = await as(ada, (m) => m.List());
    const { statuses: _, ...reported } = reportOf('m1');
    expect(first).toMatchObject({
      ...reported,
      displayName: null,
      outdated: false,
      instances: [
        {
          plugin: 'code',
          name: 'default',
          runner: 'process',
          running: true,
          hash: CODE.hash,
          status: null,
        },
      ],
    });
    expect(first!.lastSeen).toBeGreaterThanOrEqual(before);
    await as(ada, (m) => m.Report(reportOf('m1', 'renamed')));
    const [second] = await as(ada, (m) => m.List());
    expect(second!.name).toBe('renamed');
    expect(second!.lastSeen).toBeGreaterThanOrEqual(first!.lastSeen);
  });

  it("refuses another User's Connection id ConnectionTaken", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('taken')));
    expect(
      await as(bob, (m) => Effect.flip(m.Report(reportOf('taken')))),
    ).toMatchObject({ _tag: 'ConnectionTaken', id: 'taken' });
  });

  it('removes a Connection for good: its id, and its Sign-in under a new id', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('gone')));
    await as(ada, (m) => m.Remove({ id: 'gone' }));
    await as(ada, (m) => m.Remove({ id: 'gone' }));
    expect(await as(ada, (m) => m.List())).toEqual([]);
    expect(
      await as(ada, (m) => Effect.flip(m.Report(reportOf('gone')))),
    ).toMatchObject({ _tag: 'ConnectionRemoved', id: 'gone' });
    expect(
      await as(ada, (m) => Effect.flip(m.Report(reportOf('fresh')))),
    ).toMatchObject({ _tag: 'ConnectionRemoved', id: 'fresh' });
    const elsewhere = anotherSignIn(ada, 2);
    expect(
      await as(elsewhere, (m) => instancesBy(m, reportOf('fresh'))),
    ).toEqual([running('code', CODE)]);
    expect(
      await as(elsewhere, (m) => Effect.flip(m.Report(reportOf('gone')))),
    ).toMatchObject({ _tag: 'ConnectionRemoved' });
  });

  it('removes a Connection through the Heartbeat too', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('self')));
    await callOn(answerAs(ada.principal), (m) => m.Remove({ id: 'self' }));
    expect(await as(ada, (m) => m.List())).toEqual([]);
  });

  it('refuses a call with no Sign-in Unauthenticated', async () => {
    expect(
      await as(null, (m) => Effect.flip(m.Report(reportOf('nobody')))),
    ).toMatchObject({ _tag: 'Unauthenticated' });
    expect(await as(null, (m) => Effect.flip(m.List()))).toMatchObject({
      _tag: 'Unauthenticated',
    });
  });
});

describe('the Heartbeat answer', () => {
  afterEach(() => vi.useRealTimers());

  const READY = { _tag: 'Ready' } as const;

  it("lists the caller's live Computers, each with its Instances, their Release Log's about and MCP, and their Statuses", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(bob, (m) => m.Report(reportOf('bob-only')));
    const gone = anotherSignIn(ada, 2);
    await as(gone, (m) => m.Report(reportOf('ada-gone')));
    await as(gone, (m) => m.Remove({ id: 'ada-gone' }));
    await as(ada, (m) => m.Report({ ...reportOf('ada-home'), url: null }));
    await as(ada, (m) => m.Rename({ id: 'ada-home', displayName: 'Home' }));
    await as(ada, (m) =>
      m.AddInstance({
        id: 'ada-home',
        plugin: 'notes',
        name: 'work',
        runner: 'docker',
      }),
    );
    const before = Date.now();
    const { computers } = await as(ada, (m) =>
      m.Report({
        ...reportOf('ada-work', 'Work-Mac'),
        statuses: { code: { default: READY }, gone: { default: READY } },
      }),
    );
    const sorted = [...computers].sort((a, b) => a.id.localeCompare(b.id));
    expect(sorted).toEqual([
      {
        id: 'ada-home',
        name: 'Home',
        url: null,
        key: 'key-ada-home',
        lastSeen: expect.any(Number),
        reachable: false,
        instances: [
          {
            plugin: 'code',
            name: 'default',
            hash: CODE.hash,
            about: 'Writes code.',
            mcp: true,
            status: null,
          },
          {
            plugin: 'notes',
            name: 'work',
            hash: NOTES.hash,
            about: 'Notes.',
            mcp: false,
            status: null,
          },
        ],
      },
      {
        id: 'ada-work',
        name: 'Work-Mac',
        url: 'https://ada-work.tunnel.test',
        key: 'key-ada-work',
        lastSeen: expect.any(Number),
        reachable: true,
        instances: [
          {
            plugin: 'code',
            name: 'default',
            hash: CODE.hash,
            about: 'Writes code.',
            mcp: true,
            status: READY,
          },
        ],
      },
    ]);
    expect(sorted[1]!.lastSeen).toBeGreaterThanOrEqual(before);
  });

  it('lists a Computer unseen for 45 seconds as unreachable', async () => {
    const ada = signIn('ada');
    vi.useFakeTimers({ toFake: ['Date'] });
    await as(ada, (m) => m.Report(reportOf('ada-quiet')));
    vi.setSystemTime(Date.now() + 44_000);
    const soon = await as(ada, (m) => m.Report(reportOf('ada-loud')));
    expect(soon.computers.find(({ id }) => id === 'ada-quiet')?.reachable).toBe(
      true,
    );
    vi.setSystemTime(Date.now() + 1_000);
    const later = await as(ada, (m) => m.Report(reportOf('ada-loud')));
    expect(
      later.computers.map(({ id, reachable }) => ({ id, reachable })),
    ).toEqual(
      expect.arrayContaining([
        { id: 'ada-quiet', reachable: false },
        { id: 'ada-loud', reachable: true },
      ]),
    );
  });
});

describe('Instances', () => {
  const at = (id: string, plugin: string, name: string) => ({
    id,
    plugin,
    name,
  });

  it('changes the next Report and the list as one is added, stopped, started and deleted', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('p1')));
    await as(ada, (m) =>
      m.AddInstance({ ...at('p1', 'notes', 'work'), runner: 'docker' }),
    );
    expect(await as(ada, (m) => instancesBy(m, reportOf('p1')))).toEqual([
      running('code', CODE),
      running('notes', NOTES, 'work', 'docker'),
    ]);
    await as(ada, (m) => m.StopInstance(at('p1', 'notes', 'work')));
    expect(await instancesListed(ada)).toEqual([
      ['code/default', 'notes/work stopped'],
    ]);
    expect(
      (await as(ada, (m) => instancesBy(m, reportOf('p1'))))[1],
    ).toMatchObject({ name: 'work', running: false, runner: 'docker' });
    await as(ada, (m) => m.StartInstance(at('p1', 'notes', 'work')));
    expect(await instancesListed(ada)).toEqual([
      ['code/default', 'notes/work'],
    ]);
    await as(ada, (m) => m.DeleteInstance(at('p1', 'notes', 'work')));
    expect(await as(ada, (m) => instancesBy(m, reportOf('p1')))).toEqual([
      running('code', CODE),
    ]);
  });

  it('lists one Computer’s Instances with their Statuses', async () => {
    const ada = signIn('ada');
    const failed = { _tag: 'Failed', why: 'Docker is not available' } as const;
    await as(ada, (m) =>
      m.Report({ ...reportOf('st'), statuses: { code: { default: failed } } }),
    );
    expect(await as(ada, (m) => m.Instances({ id: 'st' }))).toEqual([
      {
        plugin: 'code',
        name: 'default',
        runner: 'process',
        running: true,
        hash: CODE.hash,
        status: failed,
      },
    ]);
  });

  it('runs no default Instance its User deleted, not even after another Report', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('quiet')));
    await as(ada, (m) => m.DeleteInstance(at('quiet', 'code', 'default')));
    expect(await as(ada, (m) => instancesBy(m, reportOf('quiet')))).toEqual([]);
    expect(await as(ada, (m) => instancesBy(m, reportOf('quiet')))).toEqual([]);
    expect(await instancesListed(ada)).toEqual([[]]);
  });

  it('ignores an Instance of a Plugin the Catalog no longer has', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('older')));
    await as(ada, (m) =>
      m.AddInstance({ ...at('older', 'notes', 'default'), runner: 'process' }),
    );
    const narrower = serveOver({
      guard: fakeGuard.rpc({ as: ada.principal }),
      authInfo: AUTH_INFO,
      origins: ORIGINS,
      driver,
      catalog: { code: CATALOG.code },
    });
    expect(
      await callOn(narrower, (m) => instancesBy(m, reportOf('older'))),
    ).toEqual([running('code', CODE)]);
    expect(await callOn(narrower, (m) => m.Instances({ id: 'older' }))).toEqual(
      [expect.objectContaining({ plugin: 'code', name: 'default' })],
    );
  });

  it('refuses an unknown Plugin, a bad name, a name taken, an Instance not there, and a Connection not the caller’s', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('mine-p')));
    const refused = (call: (m: Both) => Effect.Effect<unknown, unknown>) =>
      as(ada, (m) => Effect.flip(call(m)));
    expect(
      await refused((m) =>
        m.AddInstance({ ...at('mine-p', 'nowhere', 'a'), runner: 'process' }),
      ),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'nowhere' });
    expect(
      await refused((m) =>
        m.AddInstance({
          ...at('mine-p', 'notes', 'My Notes'),
          runner: 'process',
        }),
      ),
    ).toMatchObject({ _tag: 'InvalidInstanceName', name: 'My Notes' });
    expect(
      await refused((m) =>
        m.AddInstance({ ...at('mine-p', 'code', 'default'), runner: 'docker' }),
      ),
    ).toMatchObject({
      _tag: 'InstanceExists',
      plugin: 'code',
      name: 'default',
    });
    for (const call of [
      (m: Both) => m.DeleteInstance(at('mine-p', 'notes', 'default')),
      (m: Both) => m.StopInstance(at('mine-p', 'code', 'other')),
      (m: Both) => m.StartInstance(at('mine-p', 'code', 'other')),
    ])
      expect(await refused(call)).toMatchObject({ _tag: 'InstanceNotFound' });
    expect(
      await refused((m) => m.StopInstance(at('mine-p', 'nowhere', 'default'))),
    ).toMatchObject({ _tag: 'PluginNotFound' });
    for (const call of [
      (m: Both): Effect.Effect<unknown, unknown> =>
        m.AddInstance({ ...at('mine-p', 'notes', 'a'), runner: 'process' }),
      (m: Both) => m.DeleteInstance(at('mine-p', 'code', 'default')),
      (m: Both) => m.StopInstance(at('mine-p', 'code', 'default')),
      (m: Both) => m.Instances({ id: 'mine-p' }),
    ])
      expect(await as(bob, (m) => Effect.flip(call(m)))).toMatchObject({
        _tag: 'ConnectionNotFound',
        id: 'mine-p',
      });
    expect(await instancesListed(ada)).toEqual([['code/default']]);
    await as(ada, (m) => m.Remove({ id: 'mine-p' }));
    expect(
      await refused((m) => m.StartInstance(at('mine-p', 'code', 'default'))),
    ).toMatchObject({ _tag: 'ConnectionNotFound' });
  });

  it('lists the Catalog, each Plugin at its latest Release with its line and minConnect, its line empty when unknown', async () => {
    const ada = signIn('ada');
    expect(await as(ada, (m) => m.Catalog())).toEqual([
      {
        name: 'code',
        enabledByDefault: true,
        hash: CODE.hash,
        line: 'Sessions in a folder',
        minConnect: '0.0.6',
        about: 'Writes code.',
        mcp: true,
        title: 'Code',
        uses: '*',
      },
      {
        name: 'notes',
        enabledByDefault: false,
        hash: NOTES.hash,
        line: '',
        minConnect: '0.1.0',
        about: 'Notes.',
        mcp: false,
        title: 'notes',
        uses: [],
      },
    ]);
  });
});

describe('the App API', () => {
  it('renames a Connection: trimmed, kept across Reports, and blank goes back to none', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('named', 'Ada-MacBook')));
    const listed = () =>
      as(ada, (m) => m.List()).then((all) =>
        all.map(({ name, displayName }) => ({ name, displayName })),
      );
    await as(ada, (m) => m.Rename({ id: 'named', displayName: '  Work  ' }));
    expect(await listed()).toEqual([
      { name: 'Ada-MacBook', displayName: 'Work' },
    ]);
    await as(ada, (m) => m.Report(reportOf('named', 'Ada-Mac')));
    expect(await listed()).toEqual([{ name: 'Ada-Mac', displayName: 'Work' }]);
    await as(ada, (m) => m.Rename({ id: 'named', displayName: '   ' }));
    expect(await listed()).toEqual([{ name: 'Ada-Mac', displayName: null }]);
    await as(ada, (m) => m.Rename({ id: 'named', displayName: 'Again' }));
    await as(ada, (m) => m.Rename({ id: 'named', displayName: null }));
    expect(await listed()).toEqual([{ name: 'Ada-Mac', displayName: null }]);
  });

  it("refuses to rename another User's Connection, an unknown one, or a removed one", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('kept-name')));
    for (const [user, id] of [
      [bob, 'kept-name'],
      [ada, 'nowhere'],
    ] as const)
      expect(
        await as(user, (m) =>
          Effect.flip(m.Rename({ id, displayName: 'Other' })),
        ),
      ).toMatchObject({ _tag: 'ConnectionNotFound', id });
    expect(
      (await as(ada, (m) => m.List())).map(({ displayName }) => displayName),
    ).toEqual([null]);
    await as(ada, (m) => m.Remove({ id: 'kept-name' }));
    expect(
      await as(ada, (m) =>
        Effect.flip(m.Rename({ id: 'kept-name', displayName: 'Back' })),
      ),
    ).toMatchObject({ _tag: 'ConnectionNotFound' });
  });

  it("lists only the caller's Connections, never a removed one", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('ada-1')));
    await as(ada, (m) => m.Report(reportOf('ada-2')));
    await as(bob, (m) => m.Report(reportOf('bob-1')));
    await as(ada, (m) => m.Remove({ id: 'ada-2' }));
    expect((await as(ada, (m) => m.List())).map(({ id }) => id)).toEqual([
      'ada-1',
    ]);
    expect((await as(bob, (m) => m.List())).map(({ id }) => id)).toEqual([
      'bob-1',
    ]);
  });

  it("leaves another User's Connection alone when asked to remove it", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('kept')));
    await as(bob, (m) => m.Remove({ id: 'kept' }));
    await as(bob, (m) => m.Remove({ id: 'nowhere' }));
    expect((await as(ada, (m) => m.List())).map(({ id }) => id)).toEqual([
      'kept',
    ]);
  });

  it('lists a Connection below the Minimum Connect as outdated', async () => {
    const ada = signIn('ada');
    const untold = answerAs(ada.principal, {});
    await callOn(
      untold,
      (m) => m.Report({ ...reportOf('v1'), version: '0.0.2' }),
      {
        version: '0.0.2',
      },
    );
    expect(await as(ada, (m) => m.List())).toMatchObject([
      { id: 'v1', outdated: true },
    ]);
    expect(await callOn(untold, (m) => m.List())).toMatchObject([
      { id: 'v1', outdated: false },
    ]);
  });
});

describe('the routes', () => {
  it('answers /auth with how a Connection signs in, to anyone', async () => {
    const response = await answerAs(null)(new Request(`${CLOUD}/auth`));
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(await response.json()).toEqual({ ...AUTH_INFO, _v: 'v1' });
  });

  it('serves the Cloud registry to anyone: its Listings, and each file by its Package, cached for good', async () => {
    const answer = answerAs(null);
    const found = await answer(
      new Request(`${CLOUD}${SERVER_PATH}`, { headers: { origin: SITE } }),
    );
    expect(found.status).toBe(200);
    expect(new Uint8Array(await found.arrayBuffer())).toEqual(SERVER);
    expect(found.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(found.headers.get('content-type')).toMatch(/^text\/javascript/);
    expect(found.headers.get('access-control-allow-origin')).toBe('*');
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      answer(new Request(input, init)),
    );
    try {
      const read = await Effect.runPromise(
        Effect.gen(function* () {
          const registry = yield* RegistryClient;
          const [listings] = yield* Stream.runCollect(
            Stream.take(registry.list, 1),
          );
          const server = yield* registry.file(PACKAGE, 'server.mjs');
          return { listings, server };
        }).pipe(Effect.provide(RegistryClient.layer(CLOUD))),
      );
      expect(read.listings).toMatchObject([{ name: 'code', hash: PACKAGE }]);
      expect(read.server).toEqual(SERVER);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('answers a preflight to the registry from any origin', async () => {
    const preflight = await answerAs(null)(
      new Request(`${CLOUD}/registry/rpc/`, {
        method: 'OPTIONS',
        headers: {
          origin: 'https://elsewhere.example',
          'access-control-request-headers': 'content-type',
        },
      }),
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
    expect(preflight.headers.get('access-control-allow-headers')).toBe(
      'content-type',
    );
  });

  it('answers 404 for a file no Package has, or with no bucket', async () => {
    const answer = answerAs(null);
    for (const path of [
      `/registry/packages/${'d'.repeat(64)}/server.mjs`,
      `/registry/packages/${PACKAGE}/ui.mjs`,
      `/registry/packages/${PACKAGE}/secret.txt`,
      `/registry/packages/${PACKAGE.toUpperCase()}/server.mjs`,
      '/registry/packages/',
      `/releases/code/${PACKAGE}.mjs`,
    ])
      expect((await answer(new Request(`${CLOUD}${path}`))).status).toBe(404);
    const unbound = serveOver({
      guard: fakeGuard.rpc({ as: null }),
      authInfo: AUTH_INFO,
      origins: ORIGINS,
      driver,
    });
    expect((await unbound(new Request(`${CLOUD}${SERVER_PATH}`))).status).toBe(
      404,
    );
  });

  it('answers 404 anywhere else', async () => {
    expect(
      (await answerAs(null)(new Request(`${CLOUD}/elsewhere`))).status,
    ).toBe(404);
  });

  it('refuses a Heartbeat that names an Origin 403, before reading it', async () => {
    const ada = signIn('ada');
    expect(
      await as(ada, (m) => Effect.flip(m.Report(reportOf('paged'))), SITE),
    ).toBeDefined();
    const answer = answerAs(ada.principal);
    const forged = await answer(
      new Request(`${CLOUD}${HEARTBEAT_PATH}`, {
        method: 'POST',
        headers: { origin: SITE, 'content-type': 'text/plain' },
        body: JSON.stringify({ _tag: 'Request', tag: 'Report' }),
      }),
    );
    expect(forged.status).toBe(403);
    expect(forged.headers.get('access-control-allow-origin')).toBeNull();
    expect(await as(ada, (m) => m.List())).toEqual([]);
  });

  it("answers an allowed origin's preflight on the App's path, and refuses another origin 403", async () => {
    const answer = answerAs(null);
    const preflight = await answer(
      new Request(`${CLOUD}${APP_PATH}`, {
        method: 'OPTIONS',
        headers: {
          origin: SITE,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type',
        },
      }),
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(SITE);
    expect(preflight.headers.get('access-control-allow-credentials')).toBe(
      'true',
    );
    expect(preflight.headers.get('access-control-allow-headers')).toBe(
      'content-type',
    );
    const elsewhere = await answer(
      new Request(`${CLOUD}${APP_PATH}`, {
        method: 'OPTIONS',
        headers: { origin: 'https://elsewhere.app' },
      }),
    );
    expect(elsewhere.status).toBe(403);
    expect(elsewhere.headers.get('access-control-allow-origin')).toBeNull();
  });

  it("takes an allowed origin's App calls with CORS, and refuses another's before reading them", async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('from-site')));
    await as(
      ada,
      (m) => m.Rename({ id: 'from-site', displayName: 'Site' }),
      SITE,
    );
    const forged = await answerAs(ada.principal)(
      new Request(`${CLOUD}${APP_PATH}`, {
        method: 'POST',
        headers: {
          origin: 'https://pr1-code.elsewhere.app',
          'content-type': 'text/plain',
        },
        body: JSON.stringify({ _tag: 'Request', tag: 'Remove' }),
      }),
    );
    expect(forged.status).toBe(403);
    expect(await as(ada, (m) => m.List(), SITE)).toMatchObject([
      { id: 'from-site', displayName: 'Site' },
    ]);
  });

  it("refuses a Plugin page's App calls 403, though its origin is allowed, so no page acts as the User", async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('from-page')));
    for (const page of [
      'https://todos-plugin.kishore.test',
      'https://notes--abcdef0123-plugin.kishore.test',
    ]) {
      const preflight = await answerAs(ada.principal)(
        new Request(`${CLOUD}${APP_PATH}`, {
          method: 'OPTIONS',
          headers: { origin: page, 'access-control-request-method': 'POST' },
        }),
      );
      expect(preflight.status).toBe(403);
      expect(preflight.headers.get('access-control-allow-origin')).toBeNull();
      const forged = await answerAs(ada.principal)(
        new Request(`${CLOUD}${APP_PATH}`, {
          method: 'POST',
          headers: { origin: page, 'content-type': 'text/plain' },
          body: JSON.stringify({ _tag: 'Request', tag: 'Remove' }),
        }),
      );
      expect(forged.status).toBe(403);
    }
    expect(await as(ada, (m) => m.List(), SITE)).toMatchObject([
      { id: 'from-page' },
    ]);
  });
});

describe('a ke-connect below the Minimum Connect', () => {
  const raw = (
    answer: (request: Request) => Promise<Response>,
    headers: Record<string, string>,
    path = HEARTBEAT_PATH,
  ) =>
    answer(
      new Request(`${CLOUD}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/ndjson', ...headers },
        body: `${JSON.stringify({ _tag: 'Request', id: '1', tag: 'Remove', payload: { _v: 'v1', id: 'x' }, headers: [] })}\n`,
      }),
    );

  const line = (named: string) =>
    `${named} is older than Connect Cloud accepts (${MIN_CONNECT}): run \`npm i -g @kestack/connect@latest\`, then start it again.`;

  it('is answered 426 and one line of plain text, with no version header or an older one', async () => {
    const answer = answerAs(null);
    for (const [headers, named] of [
      [{}, 'This ke-connect'],
      [{ [VERSION_HEADER]: '0.0.8' }, 'ke-connect 0.0.8'],
      [{ [VERSION_HEADER]: '0.0.9-next.1' }, 'ke-connect 0.0.9-next.1'],
    ] as const) {
      const response = await raw(answer, headers);
      expect(response.status).toBe(426);
      expect(response.headers.get('content-type')).toBe(
        'text/plain; charset=utf-8',
      );
      expect(await response.text()).toBe(line(named));
    }
  });

  it('keeps nothing of a Report it refused', async () => {
    const ada = signIn('ada');
    const refused = await callOn(
      answerAs(ada.principal),
      (m) => Effect.flip(m.Report(reportOf('too-old'))),
      { version: '0.0.8' },
    );
    expect(refused).toMatchObject({ _tag: 'RpcClientError' });
    expect(await as(ada, (m) => m.List())).toEqual([]);
  });

  it('lets one at the Minimum Connect or above through', async () => {
    const ada = signIn('ada');
    for (const version of [MIN_CONNECT, '0.1.0'])
      expect(
        await callOn(
          answerAs(ada.principal),
          (m) => instancesBy(m, reportOf(`at-${version}`)),
          { version },
        ),
      ).toEqual([running('code', CODE)]);
  });

  it('checks no version when there is no Minimum Connect', async () => {
    const ada = signIn('ada');
    const untold = answerAs(ada.principal, {});
    expect((await raw(untold, {})).status).toBe(200);
  });

  it('leaves the App calls at their path alone', async () => {
    const response = await raw(answerAs(null), {}, APP_PATH);
    expect(response.status).toBe(200);
    expect(await response.text()).not.toMatch(/older than Connect Cloud/);
  });
});

const REACH_CLOUD = 'https://pr3-connect.kishore.test';
const CODE_PAGE = 'https://pr3-code-plugin.kishore.test';
const BOARD = {
  name: 'board',
  title: 'Board',
  about: 'A board of my own.',
  hash: 'c'.repeat(64),
  uses: ['code'],
  files: { 'ui.mjs': 'd'.repeat(64) },
};

type Reach = RpcClient.FromGroup<
  typeof ReachApi,
  RpcClientError.RpcClientError | VersionGap
>;

const reachAs = <A, E>(
  user: { readonly principal: Principal } | null,
  origin: string | null,
  program: (reach: Reach) => Effect.Effect<A, E>,
  connect = REACH_CLOUD,
) => {
  const answer = answerAs(user?.principal ?? null);
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    if (origin !== null) request.headers.set('origin', origin);
    return answer(request);
  };
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const protocol = yield* Layer.build(
          client(ReachApi, { url: `${connect}${REACH_PATH}` }),
        );
        const reach = yield* Effect.provideContext(
          versionedClient(ReachApi),
          protocol,
        );
        return yield* program(reach);
      }),
    ).pipe(
      Effect.provideService(
        FetchHttpClient.Fetch,
        fetch as typeof globalThis.fetch,
      ),
    ),
  );
};

describe('Local Plugins in the Heartbeat', () => {
  it('keeps what a Report says of its Local Plugins, and lists them to the App without what they use', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report({ ...reportOf('lp-1'), locals: [BOARD] }));
    const [listed] = await as(ada, (m) => m.List());
    expect(listed!.locals).toEqual([
      {
        name: 'board',
        title: 'Board',
        about: 'A board of my own.',
        hash: BOARD.hash,
      },
    ]);
    await as(ada, (m) => m.Report(reportOf('lp-1')));
    const [after] = await as(ada, (m) => m.List());
    expect(after!.locals).toEqual([]);
  });
});

describe('the Reach API', () => {
  it("answers an official Plugin's page with its Package in the Cloud registry, and a plugin key for every Computer", async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('reach-1')));
    await as(ada, (m) => m.Report({ ...reportOf('reach-2'), url: null }));
    await as(ada, (m) =>
      m.AddInstance({
        id: 'reach-2',
        plugin: 'notes',
        name: 'work',
        runner: 'process',
      }),
    );
    const reached = await reachAs(ada, CODE_PAGE, (r) => r.Reach());
    expect(reached.plugin).toBe('code');
    expect(reached.title).toBe('Code');
    expect(reached.code).toEqual({
      hash: CODE.hash,
      base: `${REACH_CLOUD}/registry/packages/${CODE.hash}`,
      withKey: false,
      files: CODE_FILES,
    });
    const computers = [...reached.computers].sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    expect(computers).toEqual([
      {
        id: 'reach-1',
        name: 'laptop',
        reachable: true,
        url: 'https://reach-1.tunnel.test',
        key: await pluginKey('key-reach-1', 'code'),
        instances: [
          { plugin: 'code', name: 'default', hash: CODE.hash, status: null },
        ],
      },
      {
        id: 'reach-2',
        name: 'laptop',
        reachable: false,
        url: null,
        key: await pluginKey('key-reach-2', 'code'),
        instances: [
          { plugin: 'code', name: 'default', hash: CODE.hash, status: null },
          { plugin: 'notes', name: 'work', hash: NOTES.hash, status: null },
        ],
      },
    ]);
  });

  it('gives an official Plugin only the Instances it may reach, and no Package when the Catalog has none', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('reach-3')));
    await as(ada, (m) =>
      m.AddInstance({
        id: 'reach-3',
        plugin: 'notes',
        name: 'default',
        runner: 'process',
      }),
    );
    const notes = await reachAs(
      ada,
      'https://pr3-notes-plugin.kishore.test',
      (r) => r.Reach(),
    );
    expect(notes.title).toBe('notes');
    expect(notes.code).toMatchObject({ hash: NOTES.hash, files: {} });
    expect(notes.computers[0]!.instances).toEqual([
      { plugin: 'notes', name: 'default', hash: NOTES.hash, status: null },
    ]);
    const unknown = await reachAs(
      ada,
      'https://pr3-nothing-plugin.kishore.test',
      (r) => r.Reach(),
    );
    expect(unknown).toMatchObject({ plugin: 'nothing', code: null });
    expect(unknown.computers[0]!.instances).toEqual([]);
  });

  it("answers a Local Plugin's page with its Package on its own Computer, and only that Computer", async () => {
    const ada = signIn('ada');
    const ready = { _tag: 'Ready' } as const;
    await as(ada, (m) =>
      m.Report({
        ...reportOf('reach-4'),
        locals: [BOARD],
        statuses: { board: { default: ready } },
      }),
    );
    await as(ada, (m) => m.Report(reportOf('reach-5')));
    const tag = await computerTag('reach-4');
    const reached = await reachAs(
      ada,
      `https://pr3-board--${tag}-plugin.kishore.test`,
      (r) => r.Reach(),
    );
    expect(reached).toEqual({
      plugin: 'board',
      title: 'Board',
      code: {
        hash: BOARD.hash,
        base: `https://reach-4.tunnel.test/registry/packages/${BOARD.hash}`,
        withKey: true,
        files: BOARD.files,
      },
      computers: [
        {
          id: 'reach-4',
          name: 'laptop',
          reachable: true,
          url: 'https://reach-4.tunnel.test',
          key: await pluginKey('key-reach-4', 'board'),
          instances: [
            {
              plugin: 'board',
              name: 'default',
              hash: BOARD.hash,
              status: ready,
            },
            { plugin: 'code', name: 'default', hash: CODE.hash, status: null },
          ],
        },
      ],
    });
    const elsewhere = await reachAs(
      ada,
      `https://pr3-board--${await computerTag('reach-5')}-plugin.kishore.test`,
      (r) => r.Reach(),
    );
    expect(elsewhere).toMatchObject({ code: null, computers: [] });
  });

  it("never answers another User's Local Plugin", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report({ ...reportOf('reach-6'), locals: [BOARD] }));
    const page = `https://pr3-board--${await computerTag('reach-6')}-plugin.kishore.test`;
    expect(await reachAs(bob, page, (r) => r.Reach())).toMatchObject({
      code: null,
      computers: [],
    });
  });

  it('refuses a call from no page NotAPage, and one from another origin or another stage 403', async () => {
    const ada = signIn('ada');
    expect(
      await reachAs(ada, null, (r) => Effect.flip(r.Reach())),
    ).toMatchObject({ _tag: 'NotAPage', origin: '' });
    for (const origin of [
      'https://evil.example',
      'https://pr4-code-plugin.kishore.test',
      'https://code-plugin.kishore.test',
      'https://pr3-code-plugin.kishore.app',
      REACH_CLOUD,
    ])
      expect(
        await reachAs(ada, origin, (r) => Effect.flip(r.Reach())),
        origin,
      ).toMatchObject({ _tag: 'RpcClientError' });
    expect(
      await reachAs(ada, CODE_PAGE, (r) => Effect.flip(r.Reach()), CLOUD),
    ).toMatchObject({ _tag: 'RpcClientError' });
  });

  it('refuses a call with no Sign-in Unauthenticated', async () => {
    expect(
      await reachAs(null, CODE_PAGE, (r) => Effect.flip(r.Reach())),
    ).toMatchObject({ _tag: 'Unauthenticated' });
  });

  it("answers a page's preflight with credentials, and refuses another origin's", async () => {
    const answer = answerAs(null);
    const preflight = await answer(
      new Request(`${REACH_CLOUD}${REACH_PATH}`, {
        method: 'OPTIONS',
        headers: {
          origin: CODE_PAGE,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type, traceparent, b3',
        },
      }),
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(
      CODE_PAGE,
    );
    expect(preflight.headers.get('access-control-allow-credentials')).toBe(
      'true',
    );
    expect(preflight.headers.get('access-control-allow-headers')).toBe(
      'content-type, traceparent, b3',
    );
    const other = await answer(
      new Request(`${REACH_CLOUD}${REACH_PATH}`, {
        method: 'OPTIONS',
        headers: { origin: 'https://pr4-code-plugin.kishore.test' },
      }),
    );
    expect(other.status).toBe(403);
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });
});
