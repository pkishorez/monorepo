import { createHash } from 'node:crypto';
import { Effect, Layer, Schema } from 'effect';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import { FetchHttpClient } from 'effect/http';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeGuard } from '@kestack/auth-toolkit/fake';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  versionedClient,
  type VersionGap,
} from '@kestack/rpc-toolkit/rpc/version-gap';
import { cloudPackages, memoryBucket } from '../db/index.js';
import { CloudClient } from '../../client/index.js';
import {
  HEARTBEAT_PATH,
  HeartbeatApi,
  type Report,
  VERSION_HEADER,
} from '@kestack/connect-protocol/heartbeat';
import { ownerTag, pluginKey } from '@kestack/connect-protocol/forward';
import { REACH_PATH, ReachApi } from '../rpc/reach/contract/index.ts';
import { UPLOAD_PATH, UploadApi } from '@kestack/connect-protocol/package';
import { APP_PATH } from '../rpc/app/contract/index.js';
import { cloudTable, serveOver } from '../index.js';

const SITE = 'https://code.test';
const ORIGINS = ['https://*.test'];
const CLOUD = 'https://connect.test';
const AUTH_INFO = { url: 'https://auth.test' };
const MIN_CLI = '0.0.9';

const CODE = {
  hash: 'a'.repeat(64),
  url: 'https://files.test/code',
  minCli: '0.0.6',
};
const NOTES = {
  hash: 'b'.repeat(64),
  url: 'https://files.test/notes',
  minCli: '0.1.0',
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

const ownPackage = (
  name: string,
  about = `The ${name} Plugin.`,
): Record<string, Uint8Array> => {
  const ui = encoder.encode(`export const ui = '${name}';`);
  const server = encoder.encode(`export default '${about}';`);
  return {
    'ui.mjs': ui,
    'server.mjs': server,
    'plugin.json': encoder.encode(
      JSON.stringify({
        name,
        title: name.charAt(0).toUpperCase() + name.slice(1),
        about,
        mcp: false,
        minCli: '0.0.6',
        files: { 'ui.mjs': sha256(ui), 'server.mjs': sha256(server) },
      }),
    ),
  };
};

type Shape = 'first' | 'evolved' | 'broken';

const entryOf = (shape: Shape) => {
  switch (shape) {
    case 'first':
      return EntityESchema.make('Entry', 'id', { text: Schema.String }).build();
    case 'evolved':
      return EntityESchema.make('Entry', 'id', { text: Schema.String })
        .evolve('v2', { mood: Schema.String }, (v1) => ({ ...v1, mood: '' }))
        .build();
    case 'broken':
      return EntityESchema.make('Entry', 'id', { text: Schema.Finite }).build();
  }
};

const tablesFile = (shape: Shape) => {
  const definition = StdTable.define('diary').primary('pk', 'sk').build();
  const entries = definition
    .entity(entryOf(shape))
    .primary({ pk: ['id'] })
    .build();
  const table = StdTable.make(definition, { entries });
  return encoder.encode(
    JSON.stringify([
      Effect.runSync(TableSnapshot.serialize(TableSnapshot.capture(table))),
    ]),
  );
};

const withTables = (
  name: string,
  tables: Uint8Array,
  about = `The ${name} Plugin.`,
): Record<string, Uint8Array> => {
  const files = ownPackage(name, about);
  const manifest = JSON.parse(new TextDecoder().decode(files['plugin.json']));
  return {
    ...files,
    'tables.json': tables,
    'plugin.json': encoder.encode(
      JSON.stringify({
        ...manifest,
        files: { ...manifest.files, 'tables.json': sha256(tables) },
      }),
    ),
  };
};

const ownKeys = (tag: string) =>
  [...packages.entries.keys()].filter((key) => key.startsWith(`own/${tag}/`));

const ownHashes = (tag: string) =>
  [...new Set(ownKeys(tag).map((key) => key.split('/')[2]))].sort();

const running = (
  plugin: string,
  version: typeof CODE & { readonly fresh?: boolean },
  runner: 'process' | 'docker' = 'process',
) => ({ plugin, runner, running: true, version: { fresh: false, ...version } });

const encoder = new TextEncoder();
const sha256 = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');
const SERVER = encoder.encode('export {};\n');
const MANIFEST = encoder.encode(
  JSON.stringify({
    name: 'code',
    about: 'Writes code.',
    mcp: true,
    minCli: '0.0.6',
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
      yield* cloudPackages(packages).publish({
        'plugin.json': MANIFEST,
        'server.mjs': SERVER,
      });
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
  options: { readonly minCli?: string } = { minCli: MIN_CLI },
) =>
  serveOver({
    guard: fakeGuard.rpc({ as: principal }),
    authInfo: AUTH_INFO,
    origins: ORIGINS,
    driver,
    official: CATALOG,
    packages,
    ...options,
  });

type Both = CloudClient['Service'] &
  RpcClient.FromGroup<
    typeof HeartbeatApi,
    RpcClientError.RpcClientError | VersionGap
  > & {
    readonly cli: RpcClient.FromGroup<
      typeof UploadApi,
      RpcClientError.RpcClientError | VersionGap
    >;
  };

const callOn = <A, E>(
  answer: (request: Request) => Promise<Response>,
  program: (cloud: Both) => Effect.Effect<A, E>,
  options: { readonly origin?: string; readonly version?: string } = {},
) => {
  const { origin, version = MIN_CLI } = options;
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
        const uploading = yield* Layer.build(
          client(UploadApi, {
            url: `${CLOUD}${UPLOAD_PATH}`,
            headers: { [VERSION_HEADER]: version },
          }),
        );
        const cli = yield* Effect.provideContext(
          versionedClient(UploadApi),
          uploading,
        );
        return yield* program({ ...app, ...heartbeat, cli });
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
  version: MIN_CLI,
  statuses: {},
  url: `https://${id}.tunnel.test`,
});

const pluginsBy = (m: Both, report: Report) =>
  Effect.map(m.Report(report), ({ plugins }) => plugins);

const pluginsListed = (user: { readonly principal: Principal }) =>
  as(user, (m) => m.List()).then((all) =>
    all.map(({ plugins }) =>
      plugins.map(
        ({ plugin, running }) => `${plugin}${running ? '' : ' stopped'}`,
      ),
    ),
  );

describe('a Report', () => {
  it('records a first Report, answers the Plugins on by default, and lists it', async () => {
    const ada = signIn('ada');
    const before = Date.now();
    expect(await as(ada, (m) => pluginsBy(m, reportOf('m1')))).toEqual([
      running('code', CODE),
    ]);
    const [first] = await as(ada, (m) => m.List());
    const { statuses: _, ...reported } = reportOf('m1');
    expect(first).toMatchObject({
      ...reported,
      displayName: null,
      outdated: false,
      plugins: [
        {
          plugin: 'code',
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
    expect(await as(elsewhere, (m) => pluginsBy(m, reportOf('fresh')))).toEqual(
      [running('code', CODE)],
    );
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

  it("lists the caller's live Computers, each with its Plugins, their Version Log's about and MCP, and their Statuses", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(bob, (m) => m.Report(reportOf('bob-only')));
    const gone = anotherSignIn(ada, 2);
    await as(gone, (m) => m.Report(reportOf('ada-gone')));
    await as(gone, (m) => m.Remove({ id: 'ada-gone' }));
    await as(ada, (m) => m.Report({ ...reportOf('ada-home'), url: null }));
    await as(ada, (m) => m.Rename({ id: 'ada-home', displayName: 'Home' }));
    await as(ada, (m) =>
      m.TurnOn({ id: 'ada-home', plugin: 'notes', runner: 'docker' }),
    );
    const before = Date.now();
    const { computers } = await as(ada, (m) =>
      m.Report({
        ...reportOf('ada-work', 'Work-Mac'),
        statuses: { code: READY, gone: READY },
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
        plugins: [
          {
            plugin: 'code',
            hash: CODE.hash,
            about: 'Writes code.',
            mcp: true,
            status: null,
          },
          {
            plugin: 'notes',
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
        plugins: [
          {
            plugin: 'code',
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

describe('Plugins', () => {
  const at = (id: string, plugin: string) => ({ id, plugin });

  it('changes the next Report and the list as one is turned on, stopped, started and turned off', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('p1')));
    await as(ada, (m) => m.TurnOn({ ...at('p1', 'notes'), runner: 'docker' }));
    expect(await as(ada, (m) => pluginsBy(m, reportOf('p1')))).toEqual([
      running('code', CODE),
      running('notes', NOTES, 'docker'),
    ]);
    await as(ada, (m) => m.Stop(at('p1', 'notes')));
    expect(await pluginsListed(ada)).toEqual([['code', 'notes stopped']]);
    expect(
      (await as(ada, (m) => pluginsBy(m, reportOf('p1'))))[1],
    ).toMatchObject({ plugin: 'notes', running: false, runner: 'docker' });
    await as(ada, (m) => m.TurnOn({ ...at('p1', 'notes'), runner: 'process' }));
    expect(
      (await as(ada, (m) => pluginsBy(m, reportOf('p1'))))[1],
    ).toMatchObject({ plugin: 'notes', running: false, runner: 'process' });
    await as(ada, (m) => m.Start(at('p1', 'notes')));
    expect(await pluginsListed(ada)).toEqual([['code', 'notes']]);
    await as(ada, (m) => m.TurnOff(at('p1', 'notes')));
    expect(await as(ada, (m) => pluginsBy(m, reportOf('p1')))).toEqual([
      running('code', CODE),
    ]);
  });

  it('lists one Computer’s Plugins with their Statuses', async () => {
    const ada = signIn('ada');
    const failed = { _tag: 'Failed', why: 'Docker is not available' } as const;
    await as(ada, (m) =>
      m.Report({ ...reportOf('st'), statuses: { code: failed } }),
    );
    expect(await as(ada, (m) => m.Plugins({ id: 'st' }))).toEqual([
      {
        plugin: 'code',
        runner: 'process',
        running: true,
        hash: CODE.hash,
        status: failed,
      },
    ]);
  });

  it('runs no Plugin on by default once its User turned it off, not even after another Report', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('quiet')));
    await as(ada, (m) => m.TurnOff(at('quiet', 'code')));
    expect(await as(ada, (m) => pluginsBy(m, reportOf('quiet')))).toEqual([]);
    expect(await as(ada, (m) => pluginsBy(m, reportOf('quiet')))).toEqual([]);
    expect(await pluginsListed(ada)).toEqual([[]]);
    await as(ada, (m) =>
      m.TurnOn({ ...at('quiet', 'code'), runner: 'docker' }),
    );
    expect(await as(ada, (m) => pluginsBy(m, reportOf('quiet')))).toEqual([
      running('code', CODE, 'docker'),
    ]);
  });

  it('ignores a Plugin the Catalog no longer has', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('older')));
    await as(ada, (m) =>
      m.TurnOn({ ...at('older', 'notes'), runner: 'process' }),
    );
    const narrower = serveOver({
      guard: fakeGuard.rpc({ as: ada.principal }),
      authInfo: AUTH_INFO,
      origins: ORIGINS,
      driver,
      official: { code: CATALOG.code },
    });
    expect(
      await callOn(narrower, (m) => pluginsBy(m, reportOf('older'))),
    ).toEqual([running('code', CODE)]);
    expect(await callOn(narrower, (m) => m.Plugins({ id: 'older' }))).toEqual([
      expect.objectContaining({ plugin: 'code' }),
    ]);
  });

  it('refuses an unknown Plugin, a Plugin that is off, and a Connection not the caller’s', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('mine-p')));
    const refused = (call: (m: Both) => Effect.Effect<unknown, unknown>) =>
      as(ada, (m) => Effect.flip(call(m)));
    expect(
      await refused((m) =>
        m.TurnOn({ ...at('mine-p', 'nowhere'), runner: 'process' }),
      ),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'nowhere' });
    for (const call of [
      (m: Both) => m.TurnOff(at('mine-p', 'notes')),
      (m: Both) => m.Stop(at('mine-p', 'notes')),
      (m: Both) => m.Start(at('mine-p', 'notes')),
    ])
      expect(await refused(call)).toMatchObject({
        _tag: 'PluginOff',
        plugin: 'notes',
      });
    expect(await refused((m) => m.Stop(at('mine-p', 'nowhere')))).toMatchObject(
      { _tag: 'PluginNotFound' },
    );
    for (const call of [
      (m: Both): Effect.Effect<unknown, unknown> =>
        m.TurnOn({ ...at('mine-p', 'notes'), runner: 'process' }),
      (m: Both) => m.TurnOff(at('mine-p', 'code')),
      (m: Both) => m.Stop(at('mine-p', 'code')),
      (m: Both) => m.Plugins({ id: 'mine-p' }),
    ])
      expect(await as(bob, (m) => Effect.flip(call(m)))).toMatchObject({
        _tag: 'ConnectionNotFound',
        id: 'mine-p',
      });
    expect(await pluginsListed(ada)).toEqual([['code']]);
    await as(ada, (m) => m.Remove({ id: 'mine-p' }));
    expect(await refused((m) => m.Start(at('mine-p', 'code')))).toMatchObject({
      _tag: 'ConnectionNotFound',
    });
  });

  it('lists the Collection, each Plugin at its latest Version with its line and Minimum CLI, its line empty when unknown', async () => {
    const ada = signIn('ada');
    expect(await as(ada, (m) => m.Collection())).toEqual([
      {
        name: 'code',
        enabledByDefault: true,
        hash: CODE.hash,
        line: 'Sessions in a folder',
        minCli: '0.0.6',
        about: 'Writes code.',
        mcp: true,
        title: 'Code',
        uses: '*',
        owner: null,
      },
      {
        name: 'notes',
        enabledByDefault: false,
        hash: NOTES.hash,
        line: '',
        minCli: '0.1.0',
        about: 'Notes.',
        mcp: false,
        title: 'notes',
        uses: [],
        owner: null,
      },
    ]);
  });
});

describe('the Cloud API', () => {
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

  it('lists a Connection below the Minimum CLI as outdated', async () => {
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

  it('serves each file of a Package to anyone, cached for good', async () => {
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
  });

  it('answers a preflight to a Package file from any origin', async () => {
    const preflight = await answerAs(null)(
      new Request(`${CLOUD}${SERVER_PATH}`, {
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
      '/registry/rpc',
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
      'https://diary--0a1b2c3d4e-plugin.kishore.test',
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

describe('Yours', () => {
  it('keeps an upload as one of Yours, on by default on every Computer, only for its owner', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    const tag = await ownerTag(ada.id);
    await as(ada, (m) => m.Report(reportOf('yours-1')));
    const uploaded = await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    expect(uploaded).toEqual({
      name: 'diary',
      id: `diary--${tag}`,
      hash: sha256(ownPackage('diary')['plugin.json']!),
      owner: tag,
      fresh: false,
    });
    expect(await as(ada, (m) => m.cli.Yours())).toEqual([
      {
        name: 'diary',
        id: `diary--${tag}`,
        title: 'Diary',
        about: 'The diary Plugin.',
        hash: uploaded.hash,
        owner: tag,
        uploadedAt: expect.any(Number),
        fresh: false,
      },
    ]);
    expect(
      (await as(ada, (m) => m.Collection())).map(({ name, owner }) => ({
        name,
        owner,
      })),
    ).toEqual([
      { name: 'code', owner: null },
      { name: `diary--${tag}`, owner: tag },
      { name: 'notes', owner: null },
    ]);
    expect(await as(ada, (m) => pluginsBy(m, reportOf('yours-1')))).toEqual([
      running('code', CODE),
      running(`diary--${tag}`, {
        hash: uploaded.hash,
        url: `${CLOUD}/own/${tag}`,
        minCli: '0.0.6',
      }),
    ]);
    expect(await as(bob, (m) => m.cli.Yours())).toEqual([]);
    expect(
      (await as(bob, (m) => m.Collection())).map(({ name }) => name),
    ).toEqual(['code', 'notes']);
  });

  it('turns one of Yours off on one Computer like an Official Plugin', async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    await as(ada, (m) => m.Report(reportOf('yours-off')));
    await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    await as(ada, (m) =>
      m.TurnOff({ id: 'yours-off', plugin: `diary--${tag}` }),
    );
    expect(
      (await as(ada, (m) => pluginsBy(m, reportOf('yours-off')))).map(
        ({ plugin }) => plugin,
      ),
    ).toEqual(['code']);
  });

  it('keeps the latest two Versions of one of Yours, and their files only', async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    const hashes: Array<string> = [];
    for (const about of ['First.', 'Second.', 'Third.'])
      hashes.push(
        (
          await as(ada, (m) =>
            m.cli.Upload({ files: ownPackage('diary', about), force: false }),
          )
        ).hash,
      );
    expect(ownHashes(tag)).toEqual([hashes[1], hashes[2]].sort());
    expect(await as(ada, (m) => m.cli.Yours())).toMatchObject([
      { name: 'diary', about: 'Third.', hash: hashes[2] },
    ]);
  });

  it("refuses an upload that is not a Plugin, or takes an Official Plugin's name", async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    const bad = { ...ownPackage('diary'), 'server.mjs': encoder.encode('x') };
    expect(
      await as(ada, (m) =>
        Effect.flip(m.cli.Upload({ files: bad, force: false })),
      ),
    ).toMatchObject({ _tag: 'UploadRefused' });
    expect(
      await as(ada, (m) =>
        Effect.flip(m.cli.Upload({ files: ownPackage('code'), force: false })),
      ),
    ).toMatchObject({ _tag: 'UploadRefused' });
    const { 'plugin.json': _, ...nameless } = ownPackage('diary');
    expect(
      await as(ada, (m) =>
        Effect.flip(m.cli.Upload({ files: nameless, force: false })),
      ),
    ).toMatchObject({ _tag: 'UploadRefused' });
    expect(ownKeys(tag)).toEqual([]);
    expect(await as(ada, (m) => m.cli.Yours())).toEqual([]);
  });

  it('deletes one of Yours: it stops on every Computer and its files go, and it can come back', async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    await as(ada, (m) => m.Report(reportOf('yours-gone')));
    await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    await as(ada, (m) => m.Delete({ name: 'diary' }));
    expect(await as(ada, (m) => m.cli.Yours())).toEqual([]);
    expect(ownKeys(tag)).toEqual([]);
    expect(
      (await as(ada, (m) => pluginsBy(m, reportOf('yours-gone')))).map(
        ({ plugin }) => plugin,
      ),
    ).toEqual(['code']);
    expect(
      await as(ada, (m) => Effect.flip(m.Delete({ name: 'diary' }))),
    ).toMatchObject({ _tag: 'PluginNotFound' });
    expect(
      await as(ada, (m) => Effect.flip(m.Delete({ name: 'code' }))),
    ).toMatchObject({ _tag: 'PluginNotFound' });
    await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    expect(
      (await as(ada, (m) => m.cli.Yours())).map(({ name }) => name),
    ).toEqual(['diary']);
  });

  it("serves the files of one of Yours by its owner's tag and hash", async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    const { hash } = await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    const answer = answerAs(null);
    const found = await answer(
      new Request(`${CLOUD}/own/${tag}/registry/packages/${hash}/ui.mjs`),
    );
    expect(found.status).toBe(200);
    expect(await found.text()).toBe(`export const ui = 'diary';`);
    expect(found.headers.get('access-control-allow-origin')).toBe('*');
    for (const path of [
      `/own/${'f'.repeat(10)}/registry/packages/${hash}/ui.mjs`,
      `/registry/packages/${hash}/ui.mjs`,
      `/own/${tag}/registry/packages/${hash}/secret.txt`,
      `/own/${tag}/elsewhere`,
      `/own/${tag.toUpperCase()}/registry/packages/${hash}/ui.mjs`,
    ])
      expect((await answer(new Request(`${CLOUD}${path}`))).status, path).toBe(
        404,
      );
  });
});

describe('an Upload that would break stored data', () => {
  const FIRST = tablesFile('first');
  const ADDED = tablesFile('evolved');
  const BREAKING = tablesFile('broken');

  it('is refused, naming the table and its change, until it is forced; then it is fresh on every Computer', async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    await as(ada, (m) => m.Report(reportOf('fresh-1')));
    const first = await as(ada, (m) =>
      m.cli.Upload({ files: withTables('diary', FIRST), force: false }),
    );
    expect(first.fresh).toBe(false);
    const refused = await as(ada, (m) =>
      Effect.flip(
        m.cli.Upload({
          files: withTables('diary', BREAKING, 'Broken.'),
          force: false,
        }),
      ),
    );
    expect(refused).toMatchObject({ _tag: 'UploadRefused' });
    expect((refused as { why: string }).why).toMatch(/table diary: .*Entry/);
    expect(
      (await as(ada, (m) => m.cli.Yours())).map(({ hash }) => hash),
    ).toEqual([first.hash]);
    const forced = await as(ada, (m) =>
      m.cli.Upload({
        files: withTables('diary', BREAKING, 'Broken.'),
        force: true,
      }),
    );
    expect(forced).toMatchObject({ id: `diary--${tag}`, fresh: true });
    expect(
      await as(ada, (m) => pluginsBy(m, reportOf('fresh-1'))),
    ).toContainEqual(
      running(`diary--${tag}`, {
        hash: forced.hash,
        url: `${CLOUD}/own/${tag}`,
        minCli: '0.0.6',
        fresh: true,
      }),
    );
    const next = await as(ada, (m) =>
      m.cli.Upload({
        files: withTables('diary', BREAKING, 'After.'),
        force: false,
      }),
    );
    expect(next.fresh).toBe(false);
  });

  it('accepts a safe change, and a Version with no tables', async () => {
    const ada = signIn('ada');
    await as(ada, (m) =>
      m.cli.Upload({ files: withTables('diary', FIRST), force: false }),
    );
    expect(
      await as(ada, (m) =>
        m.cli.Upload({
          files: withTables('diary', ADDED, 'Moods.'),
          force: false,
        }),
      ),
    ).toMatchObject({ fresh: false });
    expect(
      await as(ada, (m) =>
        m.cli.Upload({ files: ownPackage('diary', 'None.'), force: false }),
      ),
    ).toMatchObject({ fresh: false });
  });

  it('is checked against every earlier Version, even one deleted since', async () => {
    const ada = signIn('ada');
    await as(ada, (m) =>
      m.cli.Upload({ files: withTables('diary', FIRST), force: false }),
    );
    await as(ada, (m) => m.cli.Delete({ plugin: 'diary' }));
    expect(
      await as(ada, (m) =>
        Effect.flip(
          m.cli.Upload({ files: withTables('diary', BREAKING), force: false }),
        ),
      ),
    ).toMatchObject({ _tag: 'UploadRefused' });
  });

  it('is refused when it is too big, saying how big a Version may be', async () => {
    const ada = signIn('ada');
    const files = {
      ...ownPackage('diary'),
      'icon.svg': new Uint8Array(11 * 1024 * 1024),
    };
    const refused = await as(ada, (m) =>
      Effect.flip(m.cli.Upload({ files, force: false })),
    );
    expect(String((refused as { why?: string }).why ?? refused)).toMatch(
      /at most 10/,
    );
  });
});

describe('an Official Plugin that takes the name of one of Yours', () => {
  it('keeps each apart: both are in the Collection, each under its own key', async () => {
    const ada = signIn('ada');
    const tag = await ownerTag(ada.id);
    await as(ada, (m) => m.Report(reportOf('same-name')));
    await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    const later = serveOver({
      guard: fakeGuard.rpc({ as: ada.principal }),
      authInfo: AUTH_INFO,
      origins: ORIGINS,
      driver,
      official: {
        ...CATALOG,
        diary: { ...NOTES, enabledByDefault: true, about: 'Ours.', mcp: false },
      },
      packages,
      minCli: MIN_CLI,
    });
    const plugins = await callOn(later, (m) =>
      pluginsBy(m, reportOf('same-name')),
    );
    expect(plugins.map(({ plugin }) => plugin)).toEqual([
      'code',
      'diary',
      `diary--${tag}`,
    ]);
    expect(
      (await callOn(later, (m) => m.Collection())).map(({ name, owner }) => ({
        name,
        owner,
      })),
    ).toEqual([
      { name: 'code', owner: null },
      { name: 'diary', owner: null },
      { name: `diary--${tag}`, owner: tag },
      { name: 'notes', owner: null },
    ]);
  });
});

describe('a CLI below the Minimum CLI', () => {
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
    `${named} is older than Cloud accepts (${MIN_CLI}): run \`npm i -g @kestack/connect@latest\`, then start it again.`;

  it('is answered 426 and one line of plain text, with no version header or an older one', async () => {
    const answer = answerAs(null);
    for (const [headers, named] of [
      [{}, 'This CLI'],
      [{ [VERSION_HEADER]: '0.0.8' }, 'CLI 0.0.8'],
      [{ [VERSION_HEADER]: '0.0.9-next.1' }, 'CLI 0.0.9-next.1'],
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

  it('lets one at the Minimum CLI or above through', async () => {
    const ada = signIn('ada');
    for (const version of [MIN_CLI, '0.1.0'])
      expect(
        await callOn(
          answerAs(ada.principal),
          (m) => pluginsBy(m, reportOf(`at-${version}`)),
          { version },
        ),
      ).toEqual([running('code', CODE)]);
  });

  it('checks no version when there is no Minimum CLI', async () => {
    const ada = signIn('ada');
    const untold = answerAs(ada.principal, {});
    expect((await raw(untold, {})).status).toBe(200);
  });

  it('leaves the Cloud API calls at their path alone', async () => {
    const response = await raw(answerAs(null), {}, APP_PATH);
    expect(response.status).toBe(200);
    expect(await response.text()).not.toMatch(/older than Cloud/);
  });
});

const REACH_CLOUD = 'https://pr3-connect.kishore.test';
const CODE_PAGE = 'https://pr3-code-plugin.kishore.test';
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

describe('the Reach API', () => {
  it("answers an official Plugin's page with its Package in the Cloud registry, and a plugin key for every Computer", async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('reach-1')));
    await as(ada, (m) => m.Report({ ...reportOf('reach-2'), url: null }));
    await as(ada, (m) =>
      m.TurnOn({ id: 'reach-2', plugin: 'notes', runner: 'process' }),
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
        plugins: [{ plugin: 'code', hash: CODE.hash, status: null }],
      },
      {
        id: 'reach-2',
        name: 'laptop',
        reachable: false,
        url: null,
        key: await pluginKey('key-reach-2', 'code'),
        plugins: [
          { plugin: 'code', hash: CODE.hash, status: null },
          { plugin: 'notes', hash: NOTES.hash, status: null },
        ],
      },
    ]);
  });

  it('gives an official Plugin only the Plugins it may reach, and no Package when the Catalog has none', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('reach-3')));
    await as(ada, (m) =>
      m.TurnOn({ id: 'reach-3', plugin: 'notes', runner: 'process' }),
    );
    const notes = await reachAs(
      ada,
      'https://pr3-notes-plugin.kishore.test',
      (r) => r.Reach(),
    );
    expect(notes.title).toBe('notes');
    expect(notes.code).toMatchObject({ hash: NOTES.hash, files: {} });
    expect(notes.computers[0]!.plugins).toEqual([
      { plugin: 'notes', hash: NOTES.hash, status: null },
    ]);
    const unknown = await reachAs(
      ada,
      'https://pr3-nothing-plugin.kishore.test',
      (r) => r.Reach(),
    );
    expect(unknown).toMatchObject({ plugin: 'nothing', code: null });
    expect(unknown.computers[0]!.plugins).toEqual([]);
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

  it("answers one of Yours only on its owner's tagged page, with its files under the owner's tag", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    const tag = await ownerTag(ada.id);
    await as(ada, (m) => m.Report(reportOf('reach-own')));
    const { hash } = await as(ada, (m) =>
      m.cli.Upload({ files: ownPackage('diary'), force: false }),
    );
    const page = `https://pr3-diary--${tag}-plugin.kishore.test`;
    const reached = await reachAs(ada, page, (r) => r.Reach());
    expect(reached).toMatchObject({ plugin: `diary--${tag}`, title: 'Diary' });
    expect(reached.code).toMatchObject({
      hash,
      base: `${REACH_CLOUD}/own/${tag}/registry/packages/${hash}`,
    });
    expect(reached.computers[0]!.key).toBe(
      await pluginKey('key-reach-own', `diary--${tag}`),
    );
    expect(
      await reachAs(bob, page, (r) => Effect.flip(r.Reach())),
    ).toMatchObject({ _tag: 'NotAPage' });
    expect(
      await reachAs(ada, 'https://pr3-diary-plugin.kishore.test', (r) =>
        r.Reach(),
      ),
    ).toMatchObject({ plugin: 'diary', code: null });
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
