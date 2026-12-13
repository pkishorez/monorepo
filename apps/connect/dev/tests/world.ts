import { spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Exit, Layer, Schema, Scope, SubscriptionRef } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { vi } from 'vitest';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { Runtime } from '@kestack/kabuki';
import { fakeGuard, fakeSignIn } from '@kestack/auth-toolkit/fake';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { CloudClient } from '@kestack/connect-cloud/client';
import { cloudTable, serveOver } from '@kestack/connect-cloud/server';
import {
  HEARTBEAT_PATH,
  HeartbeatApi,
  VERSION_HEADER,
} from '@kestack/connect-protocol/heartbeat';
import type { Connection } from '@kestack/connect-protocol/hub';
import {
  type Release,
  type ReleaseList,
  ReleaseListJson,
} from '@kestack/connect-protocol/releases';
import { Transports, type Transport } from '@kestack/connect-plugin/ui';
import { Cli, type Input } from '../../cli/src/actor-cli/index.ts';
import {
  computerFolders,
  createFolders,
  type Where,
} from '../../cli/src/folders/index.ts';
import { agents } from '../../cli/src/services/agents/fake/index.ts';
import { layer as chatsLayer } from '../../cli/src/services/chats/real/index.ts';
import { Cloudflared } from '../../cli/src/services/cloudflared/contract/index.ts';
import { Control } from '../../cli/src/services/control/contract/index.ts';
import { hold } from '../../cli/src/services/control/real/index.ts';
import { layer as locksLayer } from '../../cli/src/services/locks/real/index.ts';
import { layer as computerLayer } from '../../cli/src/services/computer/real/index.ts';
import { layer as doorLayer } from '../../cli/src/services/door/real/index.ts';
import { layer as heartbeatLayer } from '../../cli/src/services/heartbeat/real/index.ts';
import { Live } from '../../cli/src/services/live/contract/index.ts';
import { make as makeLive } from '../../cli/src/services/live/real/index.ts';
import {
  layer as releasesLayer,
  type ReleasesOptions,
} from '../../cli/src/services/releases/real/index.ts';
import { layer as runnerLayer } from '../../cli/src/services/runner/real/index.ts';
import { layer as secretsLayer } from '../../cli/src/services/secrets/real/index.ts';
import { layerAnswering as serverLayer } from '../../cli/src/services/server/real/index.ts';
import { layer as signInLayer } from '../../cli/src/services/sign-in/real/index.ts';
import { layer as storeLayer } from '../../cli/src/services/store/real/index.ts';
import { layer as targetLayer } from '../../cli/src/services/target/real/index.ts';

export const ZONE = 'kishore.test';
export const CONNECT = `https://connect.${ZONE}`;
export const EMAIL = 'dev@kestack.test';
export const COOKIE = 'session=dev';
export const TODOS_FOLDER = fileURLToPath(
  new URL('../../plugins/todos', import.meta.url),
);
export const pluginOrigin = (plugin: string) =>
  `https://${plugin}-plugin.${ZONE}`;

const BASE_TSCONFIG = fileURLToPath(
  new URL('../../../../tsconfig.base.json', import.meta.url),
);
const RELEASES = 'releases/';

export const todosFrom = (path: string): Release => ({
  name: 'todos',
  title: 'Todos',
  about: 'A short list of to-dos kept on each Computer.',
  note: 'Built from this folder as you change it.',
  builtAt: null,
  from: { _tag: 'Folder', path },
});

export const copyOfTodos = (into: string, name = 'todos') => {
  const folder = join(into, name);
  mkdirSync(folder, { recursive: true });
  cpSync(join(TODOS_FOLDER, 'src'), join(folder, 'src'), { recursive: true });
  cpSync(join(TODOS_FOLDER, 'package.json'), join(folder, 'package.json'));
  symlinkSync(
    join(TODOS_FOLDER, 'node_modules'),
    join(folder, 'node_modules'),
    'dir',
  );
  writeFileSync(
    join(folder, 'tsconfig.json'),
    readFileSync(join(TODOS_FOLDER, 'tsconfig.json'), 'utf8').replace(
      '../../../../tsconfig.base.json',
      BASE_TSCONFIG,
    ),
  );
  if (name !== 'todos') rewrite(folder, "name: 'todos'", `name: '${name}'`);
  return folder;
};

export const rewrite = (folder: string, from: string, to: string) => {
  const file = join(folder, 'src', 'plugin.ts');
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
  writeFileSync(file, text.replace(from, to));
};

export const releaseListIn = (out: string): ReleaseList =>
  Schema.decodeUnknownSync(ReleaseListJson)(
    readFileSync(join(out, 'releases.json'), 'utf8'),
  );

export interface Deploy {
  readonly releases: ReleaseList;
  readonly assets?: string;
}

const KE_CONNECT = fileURLToPath(
  new URL('../../cli/bin/ke-connect.mjs', import.meta.url),
);
const CLI_VERSION = '0.0.6';
const original = globalThis.fetch;

const base64url = (text: string) => Buffer.from(text).toString('base64url');

export const signInToken = `local.${base64url(JSON.stringify({ id: EMAIL, email: EMAIL, name: 'dev' }))}`;

const principal = fakeSignIn(EMAIL, 'browser')!;

type Answer = (request: Request) => Promise<Response>;

const listen = async (answer: Answer) => {
  const server = createServer(async (request, response) => {
    const chunks: Array<Buffer> = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const answered = await answer(
      new Request(`http://127.0.0.1${request.url}`, {
        method: request.method ?? 'GET',
        headers: Object.entries(request.headers).flatMap(([name, value]) =>
          value === undefined
            ? []
            : [[name, Array.isArray(value) ? value.join(', ') : value]],
        ),
        ...(request.method === 'GET' || request.method === 'HEAD'
          ? {}
          : { body: Buffer.concat(chunks) }),
      }),
    );
    response.writeHead(answered.status, Object.fromEntries(answered.headers));
    response.end(Buffer.from(await answered.arrayBuffer()));
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  return {
    server,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
  };
};

const authWorker =
  (url: () => string): Answer =>
  async (request) => {
    const path = new URL(request.url).pathname.replace('/api/auth', '');
    const json = (body: unknown) => Response.json(body);
    switch (path) {
      case '/device/code':
        return json({
          device_code: 'dc',
          user_code: 'ABCD-EFGH',
          verification_uri: `${url()}/device`,
          verification_uri_complete: `${url()}/device?user_code=ABCD-EFGH`,
          interval: 0,
        });
      case '/device/token':
        return json({ access_token: signInToken, token_type: 'Bearer' });
      case '/get-session':
        return json(
          request.headers.get('authorization') === `Bearer ${signInToken}`
            ? {
                user: { id: EMAIL, email: EMAIL, name: 'dev' },
                session: { token: signInToken },
              }
            : null,
        );
      default:
        return json({ success: true });
    }
  };

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createNetServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

const bodyOf = async (request: Request) =>
  request.method === 'GET' || request.method === 'HEAD'
    ? {}
    : { body: await request.arrayBuffer() };

export const makeWorld = async (
  name: string,
  first: Deploy = { releases: [todosFrom(TODOS_FOLDER)] },
) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), `kc-${name}-`)));
  const runtime = mkdtempSync(`/tmp/kc-${name}-`);
  const servers: Array<Server> = [];
  const scopes: Array<Scope.Closeable> = [];
  const tunnels = new Map<string, number>();

  let authUrl = '';
  const auth = await listen(authWorker(() => authUrl));
  authUrl = auth.url;
  servers.push(auth.server);

  const driver = makeNodeSQLite({ path: ':memory:' });
  await Effect.runPromise(
    SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).setup,
  );
  const tunnel = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const port = tunnels.get(url.hostname);
    if (port === undefined) throw new Error(`no tunnel at ${url.hostname}`);
    return original(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
      method: request.method,
      headers: request.headers,
      ...(await bodyOf(request)),
    });
  };
  const deployed = ({ releases, assets }: Deploy) =>
    serveOver({
      guard: fakeGuard.rpc(),
      whoIs: async (request) =>
        (request.headers.get('cookie') ?? '').includes(COOKIE)
          ? principal
          : null,
      authInfo: { url: authUrl },
      origins: [`https://*.${ZONE}`],
      driver,
      linkKey: 'cloud-link-key',
      stage: null,
      fetch: tunnel,
      releases,
      hub: {
        files: [],
        file: async (path) => {
          if (assets === undefined || !path.startsWith(RELEASES)) return null;
          const file = join(assets, basename(path));
          return existsSync(file)
            ? new Response(new Uint8Array(readFileSync(file)))
            : null;
        },
      },
    });
  let worker = deployed(first);
  const deploy = (next: Deploy) => {
    worker = deployed(next);
  };
  const answer: Answer = (request) => worker(request);
  const cloud = await listen(answer);
  servers.push(cloud.server);

  const env = {
    ...process.env,
    XDG_DATA_HOME: join(home, 'share'),
    XDG_CACHE_HOME: join(home, 'cache'),
    XDG_RUNTIME_DIR: runtime,
    KE_CONNECT_CLOUD: cloud.url,
  };
  const where: Where = { env, platform: process.platform, home };

  const hub = <A, E>(
    program: (hub: CloudClient['Service']) => Effect.Effect<A, E>,
  ) =>
    Effect.runPromise(
      Effect.flatMap(CloudClient, program).pipe(
        Effect.provide(CloudClient.layer(CONNECT)),
        Effect.provideService(FetchHttpClient.Fetch, ((
          input: RequestInfo | URL,
          init?: RequestInit,
        ) => {
          const request = new Request(input, init);
          request.headers.set('authorization', `Bearer ${signInToken}`);
          return answer(request);
        }) as typeof globalThis.fetch),
      ),
    );

  const computer = async (
    computerName: string,
    options: Pick<ReleasesOptions, 'build'> & {
      readonly heartbeatEvery?: number;
    } = {},
  ) => {
    const { heartbeatEvery = 300_000, ...releasing } = options;
    const own = computerFolders(computerName, where);
    createFolders([own.home, own.cache, own.sockets.folder]);
    const port = await freePort();
    const host = `${computerName}.trycloudflare.com`;
    const store = storeLayer({
      db: own.db,
      backups: own.backups,
      version: CLI_VERSION,
      host: 'e2e',
      shortHost: 'e2e',
    });
    const signIn = signInLayer({ cloud: cloud.url, version: CLI_VERSION }).pipe(
      Layer.provideMerge(store),
    );
    const scripted = Layer.unwrap(
      Effect.map(SubscriptionRef.make(agents.initial), agents.layer),
    );
    const live = Effect.runSync(makeLive);
    const scope = Effect.runSync(Scope.make());
    scopes.push(scope);
    const held = await Effect.runPromise(
      Scope.provide(
        hold(own.sockets.control, computerName).pipe(
          Effect.provide(locksLayer),
        ),
        scope,
      ),
    );
    if (held._tag !== 'Held')
      throw new Error(`${computerName} is already running here`);
    const agentLayer = Layer.mergeAll(
      scripted,
      chatsLayer({ plugins: own.plugins }),
      doorLayer,
      targetLayer({ cloud: cloud.url }),
      Layer.succeed(Live, live),
    ).pipe(
      Layer.provideMerge(secretsLayer({ db: join(own.home, 'secrets.db') })),
    );
    const layer = Layer.mergeAll(
      heartbeatLayer({ cloud: cloud.url, version: CLI_VERSION }),
      serverLayer.pipe(Layer.provide(agentLayer)),
      agentLayer,
      runnerLayer(cloud.url, join(home, 'packages')),
      computerLayer,
      releasesLayer({
        packages: join(home, 'packages'),
        cloud: cloud.url,
        fetch: (input, init) =>
          new Request(input, init).url.startsWith(`${cloud.url}/`)
            ? original(input, init)
            : Promise.reject(new Error('no network in tests')),
        ...releasing,
      }),
      Layer.succeed(Control, held.control),
      Layer.succeed(
        Cloudflared,
        Cloudflared.of({
          open: (opened) =>
            Effect.sync(() => {
              tunnels.set(host, opened);
              return { url: `https://${host}`, closed: Effect.never };
            }),
          reachable: () => Effect.succeed(true),
        }),
      ),
    ).pipe(Layer.provideMerge(signIn), Layer.orDie);
    const input: Input = {
      connection: {
        name: computerName,
        computerName: `E2E ${computerName}`,
        cloud: cloud.url,
        version: CLI_VERSION,
        kind: 'mac',
      },
      settings: {
        heartbeatEvery,
        firstRetryAfter: 100,
        releasesEvery: 300,
        tunnel: { port, reachEvery: 60_000, rotateKeyEvery: 60 * 60_000 },
        home: own.home,
        computerSocket: own.sockets.computer,
      },
    };
    const running = await Effect.runPromise(
      Scope.provide(Runtime.scoped(Cli, { input, layer }), scope),
    );
    await Effect.runPromise(
      live.reach({
        chats: () => {
          const root = running.root;
          return root._tag === 'SignedIn' ? root.children.chats : undefined;
        },
        changes: running.changes,
      }),
    );
    return {
      own,
      port,
      stop: () => Effect.runPromise(Scope.close(scope, Exit.void)),
    };
  };

  const connection = (
    check: (connection: Connection) => boolean = () => true,
    timeout = 60_000,
    of: string | null = null,
  ) =>
    vi.waitFor(
      async () => {
        const only = (await hub((each) => each.List())).find(({ name }) =>
          of === null ? name !== STRANGER : name === `E2E ${of}`,
        );
        if (only === undefined || !check(only))
          throw new Error(`not yet: ${JSON.stringify(only?.plugins ?? null)}`);
        return only;
      },
      { timeout, interval: 200 },
    );

  const keConnect = (args: ReadonlyArray<string>) =>
    new Promise<{ readonly code: number | null; readonly output: string }>(
      (resolve) => {
        const child = spawn(process.execPath, [KE_CONNECT, ...args], {
          env,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let output = '';
        child.stdout.on('data', (chunk: Buffer) => (output += chunk));
        child.stderr.on('data', (chunk: Buffer) => (output += chunk));
        child.once('exit', (code) => resolve({ code, output }));
      },
    );

  const close = async () => {
    for (const scope of scopes.splice(0))
      await Effect.runPromise(Scope.close(scope, Exit.void));
    for (const server of servers) {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
    rmSync(home, { recursive: true, force: true });
    rmSync(runtime, { recursive: true, force: true });
  };

  return {
    home,
    cloud,
    answer,
    deploy,
    hub,
    computer,
    connection,
    keConnect,
    close,
  };
};

export type World = Awaited<ReturnType<typeof makeWorld>>;

const STRANGER = 'stranger';

export const credentialOf = (world: World, plugin: string) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const protocol = yield* Layer.build(
        client(HeartbeatApi, {
          url: `${CONNECT}${HEARTBEAT_PATH}`,
          headers: { [VERSION_HEADER]: '0.0.6' },
        }),
      );
      const heartbeat = yield* Effect.provideContext(
        versionedClient(HeartbeatApi),
        protocol,
      );
      const answer = yield* heartbeat.Report({
        id: STRANGER,
        name: STRANGER,
        key: 'stranger-key',
        version: '0.0.6',
        kind: 'linux',
        url: 'https://stranger.trycloudflare.com',
        plugins: {
          todos: {
            version: 'local-000000000000',
            title: 'Todos',
            status: { _tag: 'Ready' },
            update: null,
          },
        },
      });
      return answer.plugins.find((each) => each.plugin === plugin)!.credential;
    }).pipe(
      Effect.scoped,
      Effect.provideService(FetchHttpClient.Fetch, ((
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => {
        const request = new Request(input, init);
        request.headers.set('authorization', `Bearer ${signInToken}`);
        return world.answer(request);
      }) as typeof globalThis.fetch),
    ),
  );

export const ready =
  (plugin: string, version?: string) => (connection: Connection) =>
    connection.plugins.some(
      (each) =>
        each.plugin === plugin &&
        each.status?._tag === 'Ready' &&
        (version === undefined || each.version === version),
    );

export const mcp = (
  world: World,
  url: string,
  bearer: string | null,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) =>
  world.answer(
    new Request(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-06-18',
        ...(bearer === null ? {} : { authorization: `Bearer ${bearer}` }),
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...body }),
    }),
  );

export const inUi =
  (world: World, plugin: string) =>
  <A, E>(program: Effect.Effect<A, E, Transport>) =>
    Effect.runPromise(
      program.pipe(
        Effect.provide(
          Transports.over((path, init) => {
            const request = new Request(
              new URL(path, pluginOrigin(plugin)),
              init,
            );
            request.headers.set('cookie', COOKIE);
            request.headers.set('origin', pluginOrigin(plugin));
            return world.answer(request);
          }),
        ),
      ),
    );

export const door = (
  world: World,
  plugin: string,
  path: string,
  options: {
    readonly cookie?: boolean;
    readonly origin?: string | null;
    readonly method?: string;
    readonly body?: string;
  } = {},
) =>
  world.answer(
    new Request(`${pluginOrigin(plugin)}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        ...(options.cookie === false ? {} : { cookie: COOKIE }),
        ...(options.origin === null
          ? {}
          : { origin: options.origin ?? pluginOrigin(plugin) }),
        ...(options.body === undefined
          ? {}
          : { 'content-type': 'application/ndjson' }),
      },
      ...(options.body === undefined ? {} : { body: options.body }),
    }),
  );
