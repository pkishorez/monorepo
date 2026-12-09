import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Layer, Scope, Stream } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { afterEach, describe, expect, it } from 'vitest';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { client as socketClient } from '@kestack/rpc-toolkit/rpc/websocket';
import {
  allowsOrigin,
  assetsPath,
  CALLER_HEADER,
  COMPUTER_PATH,
  DEFAULT_ORIGINS,
  KEY_HEADER,
  keyProtocols,
  pluginHttpPath,
  pluginPath,
} from '@kestack/connect-plugin/link';
import { pluginKey } from '@kestack/connect-plugin/page';
import {
  type Directory,
  HOST_PATH,
  HostApi,
  type HostStatus,
  TOKEN_HEADER,
  UnknownToken,
} from '@kestack/connect-plugin/host';
import {
  ComputerApi,
  PluginNotAdded,
  PluginNotRemoved,
} from '../server/rpc/computer/contract/index.js';
import { RegistryClient } from '@kestack/connect-registry';
import type { Runner } from '../server/rpc/heartbeat/contract/index.js';
import { Computer } from '../services/computer/contract/index.js';
import { layer as computerLayer } from '../services/computer/real/index.js';
import { layer as locksLayer } from '../services/locks/real/index.js';
import { Plugins } from '../services/plugins/contract/index.js';
import { Registry } from '../services/registry/contract/index.js';
import { layer as registryLayer } from '../services/registry/real/index.js';
import {
  layer as pluginsLayer,
  SOURCES_ENV,
} from '../services/plugins/real/index.js';
import {
  type Caller,
  type Route,
  Server,
} from '../services/server/contract/index.js';
import { layer as serverLayer } from '../services/server/real/index.js';
import { Echo } from './fixtures/echo.js';
import {
  cleanUp,
  folder,
  packageOf,
  registryFolder,
} from './fixtures/releases.js';

afterEach(cleanUp);

process.env['NODE_OPTIONS'] = [
  process.env['NODE_OPTIONS'],
  '--conditions=@kestack/source',
]
  .filter(Boolean)
  .join(' ');

const ORIGINS = ['https://*.kishore.app'];

const COMPUTER_ID = 'computer-1';

const REPO_TSCONFIG = fileURLToPath(
  new URL('../../../../../tsconfig.json', import.meta.url),
);

const ECHO = fileURLToPath(new URL('./fixtures/echo.ts', import.meta.url));

const esbuildOfTsx = createRequire(
  createRequire(import.meta.url).resolve('tsx/package.json'),
)('esbuild') as { buildSync: (options: Record<string, unknown>) => unknown };

const DIRECTORY: Directory = { computers: [] };

const dockerUp = (() => {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
})();

const NO_CLOUD = 'http://127.0.0.1:9';

const services = () =>
  Layer.mergeAll(pluginsLayer(folder()), serverLayer, computerLayer).pipe(
    Layer.provideMerge(
      registryLayer({
        folder: registryFolder(),
        cache: folder(),
        cloud: NO_CLOUD,
      }),
    ),
    Layer.provideMerge(locksLayer),
  );

type Live = Plugins | Registry | Server | Computer | Scope.Scope;

const live = <A, E>(effect: Effect.Effect<A, E, Live>) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const context = yield* Layer.build(services());
        return yield* effect.pipe(Effect.provideContext(context));
      }),
    ),
  );

const hosted = Effect.gen(function* () {
  const told = new Map<string, Array<HostStatus>>();
  const plugins = yield* Plugins;
  const port = yield* plugins.host({
    setStatus: (token, status) =>
      Effect.suspend(() => {
        const heard = told.get(token);
        if (heard === undefined) return Effect.fail(new UnknownToken());
        heard.push(status);
        return Effect.void;
      }),
    directory: (token) =>
      told.has(token)
        ? Stream.concat(Stream.succeed(DIRECTORY), Stream.never)
        : Stream.fail(new UnknownToken()),
  });
  return { port, told };
});

type Host = Effect.Success<typeof hosted>;

const settled = (statuses: ReadonlyArray<HostStatus>) =>
  statuses.some((each) => each._tag === 'Ready' || each._tag === 'Failed');

const started = (
  host: Host,
  file: string,
  options: {
    readonly runner?: Runner;
    readonly data?: string;
    readonly settles?: boolean;
  } = {},
) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const root = folder();
    const token = randomBytes(16).toString('hex');
    const told: Array<HostStatus> = [];
    host.told.set(token, told);
    const port = yield* Effect.orDie(plugins.port);
    const start = {
      id: `test/echo/${token.slice(0, 6)}`,
      file,
      data: options.data ?? join(root, 'data'),
      assets: assetsPath(COMPUTER_ID, 'echo', 'default'),
      port,
      hostPort: host.port,
      token,
      log: join(root, 'plugin.log'),
    };
    const running = yield* Effect.orDie(
      plugins.runner(options.runner ?? 'process').start(start),
    );
    yield* Effect.promise(async () => {
      for (let tries = 0; tries < 600 && !settled(told); tries++)
        await new Promise((resolve) => setTimeout(resolve, 50));
    }).pipe(Effect.when(Effect.succeed(options.settles ?? true)));
    if (!settled(told) && (options.settles ?? true))
      console.log(readFileSync(start.log, 'utf8'));
    return { ...start, running, told };
  });

const releaseFile = (name: 'echo.mjs' | 'failing.mjs' | 'headers.mjs') =>
  Effect.gen(function* () {
    const release = packageOf(name);
    const { file } = yield* Effect.orDie(
      (yield* Plugins).release({
        plugin: 'echo',
        release: { ...release, minConnect: '0.0.0' },
        runner: 'process',
      }),
    );
    return file;
  });

const routed = (
  routes: () => Record<string, { hash: string; route: Route }>,
  computer: string,
  callers: Readonly<Record<string, Caller>> = {},
) =>
  Effect.gen(function* () {
    let keys: ReadonlyArray<string> = ['first-key'];
    const port = yield* (yield* Server).listen({
      port: 0,
      origins: ORIGINS,
      keys: () => keys,
      computer: () => computer,
      self: () => COMPUTER_ID,
      route: (plugin, instance, hash) => {
        const found = routes()[`${plugin}/${instance}`];
        return found === undefined || (hash !== null && found.hash !== hash)
          ? null
          : found.route;
      },
      caller: (plugin) => callers[plugin] ?? { uses: [], package: null },
    });
    return {
      port,
      rotate: (...next: ReadonlyArray<string>) => {
        keys = next;
      },
    };
  });

const servedRegistry = (from: string) =>
  Effect.acquireRelease(
    Effect.callback<{
      readonly url: string;
      readonly asked: Array<string>;
      readonly close: () => void;
    }>((resume) => {
      const asked: Array<string> = [];
      const server = createServer((request, response) => {
        asked.push(request.url ?? '');
        const file = (request.url ?? '').split('/').at(-1) ?? '';
        try {
          const body = readFileSync(join(from, file));
          response.writeHead(200);
          response.end(body);
        } catch {
          response.writeHead(404);
          response.end();
        }
      });
      server.listen(0, '127.0.0.1', () =>
        resume(
          Effect.succeed({
            url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
            asked,
            close: () => {
              server.closeAllConnections();
              server.close();
            },
          }),
        ),
      );
    }),
    ({ close }) => Effect.sync(close),
  );

const linkedWith = (callers: Readonly<Record<string, Caller>> = {}) =>
  Effect.gen(function* () {
    const host = yield* hosted;
    const release = packageOf('echo.mjs');
    const registry = yield* Registry;
    const { file } = yield* Effect.orDie(
      (yield* Plugins).release({
        plugin: 'echo',
        release: { ...release, minConnect: '0.0.0' },
        runner: 'process',
      }),
    );
    const echo = yield* started(host, file);
    const root = folder();
    const computer = join(root, 'computer.sock');
    yield* (yield* Computer).answer(computer, {
      reportNow: Effect.void,
      statuses: Stream.succeed({ echo: { default: { _tag: 'Ready' } } }),
      logFile: () => Effect.succeed(echo.log),
      restart: () => Effect.void,
      addPlugin: () => Effect.fail(new PluginNotAdded({ why: 'not here' })),
      removePlugin: (name) =>
        Effect.fail(new PluginNotRemoved({ name, why: 'not here' })),
      registry: { list: registry.locals, file: registry.file },
    });
    const router = yield* routed(
      () => ({
        'echo/default': {
          hash: release.hash,
          route: { port: echo.port, token: echo.token },
        },
      }),
      computer,
      callers,
    );
    const path = pluginPath('echo', 'default', release.hash);
    return {
      ...router,
      echo,
      hash: release.hash,
      http: `http://127.0.0.1:${router.port}${path}`,
      ws: `ws://127.0.0.1:${router.port}${path}`,
    };
  });

const linked = linkedWith();

const computerOver = (url: string, key: string) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      httpClient(ComputerApi, { url, headers: { [KEY_HEADER]: key } }),
    );
    return yield* RpcClient.make(ComputerApi).pipe(
      Effect.provideContext(context),
    );
  });

const MCP_HEADERS = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  'mcp-protocol-version': '2025-06-18',
};

const overHttp = (url: string, key: string) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      httpClient(Echo, { url, headers: { [KEY_HEADER]: key } }),
    );
    return yield* RpcClient.make(Echo).pipe(Effect.provideContext(context));
  });

const overSocket = (url: string, key: string) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      socketClient(Echo, {
        url,
        protocols: keyProtocols(key),
        retryTransientErrors: false,
      }),
    );
    return yield* RpcClient.make(Echo).pipe(Effect.provideContext(context));
  });

const hostOver = (port: number, token: string) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolHttp({
        url: `http://127.0.0.1:${port}${HOST_PATH}`,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.setHeader(TOKEN_HEADER, token),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
    return yield* RpcClient.make(HostApi).pipe(Effect.provideContext(protocol));
  });

const closeOf = (url: string, protocols: ReadonlyArray<string>) =>
  new Promise<{ code: number; reason: string }>((resolve) => {
    const socket = new WebSocket(url, [...protocols]);
    socket.addEventListener('close', (event) =>
      resolve({ code: event.code, reason: event.reason }),
    );
  });

const post = (url: string, headers: Record<string, string> = {}) =>
  Effect.promise(() => fetch(url, { method: 'POST', body: '', headers }));

const ASSET_BYTES = Buffer.from(
  Array.from({ length: 1000 }, (_, at) => at % 256),
);

const withAssets = Effect.gen(function* () {
  const at = yield* linked;
  const folder = join(at.echo.data, 'assets');
  mkdirSync(join(folder, 'videos'), { recursive: true });
  writeFileSync(join(folder, 'videos', 'clip one.mp4'), ASSET_BYTES);
  writeFileSync(join(folder, 'cat.png'), ASSET_BYTES);
  mkdirSync(join(folder, 'assets'), { recursive: true });
  writeFileSync(join(folder, 'assets', 'inner.png'), ASSET_BYTES);
  writeFileSync(join(at.echo.data, 'secret.txt'), 'not an asset');
  const base = `http://127.0.0.1:${at.port}${assetsPath(COMPUTER_ID, 'echo', 'default')}`;
  return { ...at, base };
});

const get = (url: string, headers: Record<string, string> = {}) =>
  Effect.promise(() => fetch(url, { headers }));

const rawGet = (port: number, path: string) =>
  Effect.promise(
    () =>
      new Promise<{ status: number; body: string }>((resolve, reject) => {
        const asked = request(
          { host: '127.0.0.1', port, path, method: 'GET' },
          (answered) => {
            let body = '';
            answered.on('data', (chunk) => (body += chunk));
            answered.on('end', () =>
              resolve({ status: answered.statusCode ?? 0, body }),
            );
          },
        );
        asked.on('error', reject);
        asked.end();
      }),
  );

describe('the Computer registry through the tunnel', () => {
  it(
    'serves each file of a local Package and lists them, only with the key',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const base = `http://127.0.0.1:${at.port}`;
          const manifest = yield* get(
            `${base}/registry/packages/${at.hash}/plugin.json`,
            { [KEY_HEADER]: 'first-key', origin: 'https://app.kishore.app' },
          );
          expect(manifest.status).toBe(200);
          expect(manifest.headers.get('access-control-allow-origin')).toBe(
            'https://app.kishore.app',
          );
          expect(yield* Effect.promise(() => manifest.json())).toMatchObject({
            name: 'echo',
          });
          expect(
            (yield* get(`${base}/registry/packages/${at.hash}/plugin.json`))
              .status,
          ).toBe(401);
          expect(
            (yield* get(`${base}/registry/packages/${at.hash}/ui.html`, {
              [KEY_HEADER]: 'first-key',
            })).status,
          ).toBe(404);
          const listed = yield* Effect.flatMap(RegistryClient, (client) =>
            client.list.pipe(
              Stream.filter((listings) => listings.length > 0),
              Stream.runHead,
            ),
          ).pipe(
            Effect.provide(
              RegistryClient.layer(base, {
                headers: { [KEY_HEADER]: 'first-key' },
              }),
            ),
          );
          expect(listed).toMatchObject({
            value: [{ name: 'echo', hash: at.hash }],
          });
        }),
      ),
    30_000,
  );
});

describe('Plugin Assets through the Computer', () => {
  it(
    'serves a file from the Instance assets folder with no key, typed by its name',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* withAssets;
          const video = yield* get(`${at.base}/videos/clip%20one.mp4`, {
            origin: 'https://elsewhere.example',
          });
          expect(video.status).toBe(200);
          expect(video.headers.get('content-type')).toBe('video/mp4');
          expect(video.headers.get('accept-ranges')).toBe('bytes');
          expect(video.headers.get('access-control-allow-origin')).toBe('*');
          expect(
            Buffer.from(yield* Effect.promise(() => video.arrayBuffer())),
          ).toEqual(ASSET_BYTES);
          const image = yield* get(`${at.base}/cat.png`);
          expect(image.headers.get('content-type')).toBe('image/png');
        }),
      ),
    30_000,
  );

  it(
    'answers a byte range, so a video can seek',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* withAssets;
          const part = yield* get(`${at.base}/videos/clip%20one.mp4`, {
            range: 'bytes=100-199',
          });
          expect(part.status).toBe(206);
          expect(part.headers.get('content-range')).toBe('bytes 100-199/1000');
          expect(
            Buffer.from(yield* Effect.promise(() => part.arrayBuffer())),
          ).toEqual(ASSET_BYTES.subarray(100, 200));
        }),
      ),
    30_000,
  );

  it(
    'serves nothing outside the assets folder, nor for another Computer or Instance',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* withAssets;
          const prefix = assetsPath(COMPUTER_ID, 'echo', 'default');
          for (const path of [
            `${prefix}/../secret.txt`,
            `${prefix}/%2e%2e/secret.txt`,
            `${prefix}/..%2Fsecret.txt`,
            `${prefix}/videos/../../secret.txt`,
            `${prefix}/videos%2F..%2F..%2Fsecret.txt`,
            `${prefix}/missing.png`,
            `${assetsPath('computer-2', 'echo', 'default')}/cat.png`,
            `${assetsPath(COMPUTER_ID, 'echo', 'other')}/cat.png`,
          ]) {
            const answered = yield* rawGet(at.port, path);
            expect(answered.status, path).toBe(404);
            expect(answered.body, path).not.toContain('not an asset');
          }
        }),
      ),
    30_000,
  );

  it(
    'still asks for the key everywhere else',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* withAssets;
          expect((yield* post(at.http)).status).toBe(401);
          expect((yield* post(`${at.base}/cat.png`)).status).toBe(405);
          const closed = yield* Effect.promise(() =>
            closeOf(`${at.base.replace(/^http/, 'ws')}/cat.png`, []),
          );
          expect(closed.code).not.toBe(1000);
        }),
      ),
    30_000,
  );

  it(
    'gives the Plugin a reference to each file that never names the tunnel',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* withAssets;
          const echo = yield* overHttp(at.http, 'first-key');
          const prefix = assetsPath(COMPUTER_ID, 'echo', 'default');
          expect(yield* echo.assets({ file: './assets/a b/c.png' })).toEqual({
            ref: `${prefix}/a%20b/c.png`,
            all: [
              `${prefix}/assets/inner.png`,
              `${prefix}/cat.png`,
              `${prefix}/videos/clip%20one.mp4`,
            ],
          });
          const inner = yield* get(
            `http://127.0.0.1:${at.port}${prefix}/assets/inner.png`,
          );
          expect(inner.status).toBe(200);
        }),
      ),
    30_000,
  );
});

describe('a call through the Computer to an Instance', () => {
  it(
    'reaches the Instance over HTTP with the key in its header',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const echo = yield* overHttp(at.http, 'first-key');
          expect(yield* echo.echo({ text: 'hi' })).toBe('hi');
          expect(
            Array.from(yield* Stream.runCollect(echo.count({ to: 3 }))),
          ).toEqual([1, 2, 3]);
        }),
      ),
    30_000,
  );

  it(
    'reaches the Instance over a WebSocket with the key as a subprotocol',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const echo = yield* overSocket(at.ws, 'first-key');
          expect(yield* echo.echo({ text: 'hi' })).toBe('hi');
          expect(
            Array.from(yield* Stream.runCollect(echo.count({ to: 4 }))),
          ).toEqual([1, 2, 3, 4]);
        }),
      ),
    30_000,
  );

  it(
    'keeps an open socket when the key changes, and refuses a new one with the old key',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const echo = yield* overSocket(at.ws, 'first-key');
          expect(yield* echo.echo({ text: 'before' })).toBe('before');
          at.rotate('second-key');
          expect(yield* echo.echo({ text: 'after' })).toBe('after');
          const closed = yield* Effect.promise(() =>
            closeOf(at.ws, keyProtocols('first-key')),
          );
          expect(closed.code).toBe(4401);
          const fresh = yield* overSocket(at.ws, 'second-key');
          expect(yield* fresh.echo({ text: 'new' })).toBe('new');
        }),
      ),
    30_000,
  );

  it(
    'takes the key before the last one while it is still held, and refuses it once let go',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          at.rotate('second-key', 'first-key');
          const before = yield* overHttp(at.http, 'first-key');
          expect(yield* before.echo({ text: 'grace' })).toBe('grace');
          at.rotate('second-key');
          expect(
            (yield* post(at.http, { [KEY_HEADER]: 'first-key' })).status,
          ).toBe(401);
        }),
      ),
    30_000,
  );

  it(
    'refuses a call without the key, or with an old one',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          expect((yield* post(at.http)).status).toBe(401);
          expect(
            (yield* post(at.http, { [KEY_HEADER]: 'old-key' })).status,
          ).toBe(401);
        }),
      ),
    30_000,
  );

  it(
    'answers 404 for another Release, an Instance it does not run, and any other path',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const headers = { [KEY_HEADER]: 'first-key' };
          const base = `http://127.0.0.1:${at.port}`;
          for (const path of [
            pluginPath('echo', 'default', 'f'.repeat(64)),
            pluginPath('echo', 'work', at.hash),
            pluginPath('notes', 'default', at.hash),
            '/echo/static/index.html',
          ])
            expect((yield* post(`${base}${path}`, headers)).status).toBe(404);
          const closed = yield* Effect.promise(() =>
            closeOf(
              `ws://127.0.0.1:${at.port}${pluginPath('echo', 'default', 'f'.repeat(64))}`,
              keyProtocols('first-key'),
            ),
          );
          expect(closed.code).not.toBe(1000);
        }),
      ),
    30_000,
  );

  it(
    'answers its health without a key, for the reachability check',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const health = yield* Effect.promise(() =>
            fetch(`http://127.0.0.1:${at.port}/health`),
          );
          expect(health.status).toBe(200);
        }),
      ),
    30_000,
  );

  it(
    'lets in only pages from the allowed origins, answering their preflight',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const preflight = yield* Effect.promise(() =>
            fetch(at.http, {
              method: 'OPTIONS',
              headers: { origin: 'https://code.kishore.app' },
            }),
          );
          expect(preflight.status).toBe(204);
          expect(
            preflight.headers.get('access-control-allow-headers'),
          ).toContain(KEY_HEADER);
          const foreign = yield* post(at.http, {
            origin: 'https://evil.example',
            [KEY_HEADER]: 'first-key',
          });
          expect(foreign.status).toBe(403);
        }),
      ),
    30_000,
  );

  it(
    'passes /rpc to the Computer API, not to an Instance',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const computer = yield* computerOver(
            `http://127.0.0.1:${at.port}${COMPUTER_PATH}`,
            'first-key',
          );
          yield* computer.ReportNow();
          const first = yield* Stream.runHead(computer.Statuses());
          expect(first).toMatchObject({
            value: { echo: { default: { _tag: 'Ready' } } },
          });
          const lines = yield* computer.Log({
            plugin: 'echo',
            name: 'default',
          });
          expect(Array.isArray(lines)).toBe(true);
          expect(
            (yield* post(`http://127.0.0.1:${at.port}${COMPUTER_PATH}`)).status,
          ).toBe(401);
        }),
      ),
    30_000,
  );

  it(
    'passes /plugins/<plugin>/<instance>/<sha>/mcp to the Instance’s MCP',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const url = `http://127.0.0.1:${at.port}${pluginPath('echo', 'default', at.hash, 'mcp')}`;
          const headers = { ...MCP_HEADERS, [KEY_HEADER]: 'first-key' };
          const opened = yield* Effect.promise(() =>
            fetch(url, {
              method: 'POST',
              headers,
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 0,
                method: 'initialize',
                params: {
                  protocolVersion: '2025-06-18',
                  capabilities: {},
                  clientInfo: { name: 'test', version: '0.0.0' },
                },
              }),
            }),
          );
          expect(opened.status).toBe(200);
          const session = opened.headers.get('mcp-session-id') ?? '';
          expect(session).not.toBe('');
          yield* Effect.promise(() => opened.text());
          const listed = yield* Effect.promise(() =>
            fetch(url, {
              method: 'POST',
              headers: { ...headers, 'mcp-session-id': session },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'tools/list',
                params: {},
              }),
            }).then((response) => response.text()),
          );
          expect(listed).toContain('"echo"');
        }),
      ),
    30_000,
  );

  it(
    'hands the Instance its token and never the key',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const headers = yield* started(
            host,
            yield* releaseFile('headers.mjs'),
            { settles: false },
          );
          const hash = 'a'.repeat(64);
          const router = yield* routed(
            () => ({
              'headers/default': {
                hash,
                route: { port: headers.port, token: headers.token },
              },
            }),
            join(folder(), 'computer.sock'),
          );
          const answered = yield* Effect.promise(async () => {
            while (true) {
              const response = await fetch(
                `http://127.0.0.1:${router.port}${pluginPath('headers', 'default', hash)}?x=1`,
                {
                  method: 'POST',
                  body: '{}',
                  headers: {
                    [KEY_HEADER]: 'first-key',
                    [TOKEN_HEADER]: 'forged',
                  },
                },
              );
              if (response.status !== 503) return response.json();
              await new Promise((resolve) => setTimeout(resolve, 50));
            }
          });
          expect(answered.path).toBe('/rpc?x=1');
          expect(answered.headers[TOKEN_HEADER]).toBe(headers.token);
          expect(JSON.stringify(answered.headers)).not.toContain('first-key');
        }),
      ),
    30_000,
  );

  it(
    'answers 503 while the Instance is starting or not listening yet',
    () =>
      live(
        Effect.gen(function* () {
          const hash = 'a'.repeat(64);
          const free = yield* Effect.orDie((yield* Plugins).port);
          const router = yield* routed(
            () => ({
              'echo/default': { hash, route: 'starting' },
              'echo/work': { hash, route: { port: free, token: 't' } },
            }),
            join(folder(), 'computer.sock'),
          );
          const headers = { [KEY_HEADER]: 'first-key' };
          for (const name of ['default', 'work'])
            expect(
              (yield* post(
                `http://127.0.0.1:${router.port}${pluginPath('echo', name, hash)}`,
                headers,
              )).status,
            ).toBe(503);
        }),
      ),
    30_000,
  );
});

const PAGE_ORIGIN = 'https://pr12-board--0a1b2c3d4e-plugin.kishore.app';

const keyOf = (plugin: string, key = 'first-key') =>
  Effect.promise(() => pluginKey(key, plugin));

const headersRouted = (callers: Readonly<Record<string, Caller>> = {}) =>
  Effect.gen(function* () {
    const host = yield* hosted;
    const headers = yield* started(host, yield* releaseFile('headers.mjs'), {
      settles: false,
    });
    const hash = 'a'.repeat(64);
    const router = yield* routed(
      () => ({
        'headers/default': {
          hash,
          route: { port: headers.port, token: headers.token },
        },
      }),
      join(folder(), 'computer.sock'),
      callers,
    );
    const base = `http://127.0.0.1:${router.port}`;
    yield* Effect.promise(async () => {
      while (
        (await fetch(`${base}${pluginHttpPath('headers', 'default')}/`))
          .status === 503
      )
        await new Promise((resolve) => setTimeout(resolve, 50));
    });
    return {
      ...router,
      token: headers.token,
      base,
      rpc: `${base}${pluginPath('headers', 'default', hash)}`,
      http: `${base}${pluginHttpPath('headers', 'default')}`,
    };
  });

interface Seen {
  readonly method: string;
  readonly path: string;
  readonly headers: Record<string, string>;
  readonly body: string;
}

const seen = (
  url: string,
  init: RequestInit = {},
): Effect.Effect<{ status: number; seen: Seen | null; cors: string | null }> =>
  Effect.promise(async () => {
    const response = await fetch(url, init);
    const text = await response.text();
    return {
      status: response.status,
      seen: response.status === 200 ? (JSON.parse(text) as Seen) : null,
      cors: response.headers.get('access-control-allow-origin'),
    };
  });

const firstMessage = (url: string, protocols: ReadonlyArray<string> = []) =>
  new Promise<Seen>((resolve, reject) => {
    const socket = new WebSocket(url, [...protocols]);
    socket.addEventListener('message', (event) => {
      resolve(JSON.parse(String(event.data)) as Seen);
      socket.close();
    });
    socket.addEventListener('close', (event) =>
      reject(new Error(`closed ${event.code}`)),
    );
  });

describe('a Plugin page calling an Instance with its plugin key', () => {
  it(
    'reaches its own Plugin over HTTP and a WebSocket, as with the Key',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const key = yield* keyOf('echo');
          const echo = yield* overHttp(at.http, key);
          expect(yield* echo.echo({ text: 'page' })).toBe('page');
          const socket = yield* overSocket(at.ws, key);
          expect(yield* socket.echo({ text: 'socket' })).toBe('socket');
        }),
      ),
    30_000,
  );

  it(
    'reaches another Plugin only when it uses it',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const board = yield* keyOf('board');
          expect(
            (yield* post(at.http, { [KEY_HEADER]: board, origin: PAGE_ORIGIN }))
              .status,
          ).toBe(403);
          const closed = yield* Effect.promise(() =>
            closeOf(at.ws, keyProtocols(board)),
          );
          expect(closed.code).not.toBe(1000);
        }),
      ),
    30_000,
  );

  it(
    'is taken for the Key before the last while it is held, and refused once let go',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const key = yield* keyOf('echo');
          at.rotate('second-key', 'first-key');
          const before = yield* overHttp(at.http, key);
          expect(yield* before.echo({ text: 'grace' })).toBe('grace');
          at.rotate('second-key');
          expect((yield* post(at.http, { [KEY_HEADER]: key })).status).toBe(
            401,
          );
          const closed = yield* Effect.promise(() =>
            closeOf(at.ws, keyProtocols(key)),
          );
          expect(closed.code).toBe(4401);
          const fresh = yield* overHttp(
            at.http,
            yield* keyOf('echo', 'second-key'),
          );
          expect(yield* fresh.echo({ text: 'new' })).toBe('new');
        }),
      ),
    30_000,
  );

  it(
    'refuses a key no Computer Key made',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const forged = `echo.${'A'.repeat(43)}`;
          expect((yield* post(at.http, { [KEY_HEADER]: forged })).status).toBe(
            401,
          );
          const other = yield* keyOf('echo', 'other-key');
          expect((yield* post(at.http, { [KEY_HEADER]: other })).status).toBe(
            401,
          );
        }),
      ),
    30_000,
  );

  it(
    'never opens the Computer API or the Registry API, and only its own Package',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const base = `http://127.0.0.1:${at.port}`;
          const key = yield* keyOf('echo');
          expect(
            (yield* post(`${base}${COMPUTER_PATH}`, { [KEY_HEADER]: key }))
              .status,
          ).toBe(403);
          expect(
            (yield* post(`${base}/registry/rpc`, { [KEY_HEADER]: key })).status,
          ).toBe(403);
          expect(
            (yield* get(`${base}/registry/packages/${at.hash}/plugin.json`, {
              [KEY_HEADER]: key,
            })).status,
          ).toBe(403);
        }),
      ),
    30_000,
  );

  it(
    'reads the files of its own Local Plugin Package from the Computer registry',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linkedWith({
            echo: { uses: [], package: packageOf('echo.mjs').hash },
          });
          const base = `http://127.0.0.1:${at.port}`;
          const own = yield* get(
            `${base}/registry/packages/${at.hash}/plugin.json`,
            { [KEY_HEADER]: yield* keyOf('echo'), origin: PAGE_ORIGIN },
          );
          expect(own.status).toBe(200);
          expect(own.headers.get('access-control-allow-origin')).toBe(
            PAGE_ORIGIN,
          );
          expect(
            (yield* get(`${base}/registry/packages/${at.hash}/plugin.json`, {
              [KEY_HEADER]: yield* keyOf('board'),
            })).status,
          ).toBe(403);
        }),
      ),
    30_000,
  );

  it(
    'reaches another Plugin it uses',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linkedWith({
            board: { uses: ['echo'], package: null },
          });
          const echo = yield* overHttp(at.http, yield* keyOf('board'));
          expect(yield* echo.echo({ text: 'used' })).toBe('used');
        }),
      ),
    30_000,
  );
});

describe('what an Instance is told of its caller', () => {
  it(
    'names the caller of each call, the App as connect, and drops any caller sent',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* headersRouted({
            board: { uses: ['headers'], package: null },
          });
          const asMaster = yield* seen(at.rpc, {
            method: 'POST',
            headers: { [KEY_HEADER]: 'first-key', [CALLER_HEADER]: 'bot' },
          });
          expect(asMaster.seen?.headers[CALLER_HEADER]).toBe('connect');
          const asBoard = yield* seen(at.rpc, {
            method: 'POST',
            headers: {
              [KEY_HEADER]: yield* keyOf('board'),
              [CALLER_HEADER]: 'connect',
              origin: PAGE_ORIGIN,
            },
          });
          expect(asBoard.seen?.headers[CALLER_HEADER]).toBe('board');
          expect(asBoard.cors).toBe(PAGE_ORIGIN);
          const board = yield* keyOf('board');
          const message = yield* Effect.promise(() =>
            firstMessage(at.rpc.replace(/^http/, 'ws'), keyProtocols(board)),
          );
          expect(message.headers[CALLER_HEADER]).toBe('board');
          expect(message.headers['sec-websocket-protocol']).toBe('ke-connect');
        }),
      ),
    30_000,
  );
});

describe('the open /http door of an Instance', () => {
  it(
    'passes any method, its body, path and query to the Instance with no key',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* headersRouted();
          const put = yield* seen(`${at.http}/notes/1?x=2`, {
            method: 'PUT',
            body: 'a body',
            headers: {
              origin: 'https://anyone.example',
              [CALLER_HEADER]: 'connect',
              [TOKEN_HEADER]: 'forged',
            },
          });
          expect(put.status).toBe(200);
          expect(put.cors).toBe('https://anyone.example');
          expect(put.seen).toMatchObject({
            method: 'PUT',
            path: '/http/notes/1?x=2',
            body: 'a body',
          });
          expect(put.seen?.headers[TOKEN_HEADER]).toBe(at.token);
          expect(put.seen?.headers[CALLER_HEADER]).toBeUndefined();
          const root = yield* seen(at.http);
          expect(root.seen?.path).toBe('/http/');
        }),
      ),
    30_000,
  );

  it(
    'names the caller when a valid key comes, and only then',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* headersRouted();
          const keyed = yield* seen(`${at.http}/x`, {
            headers: { [KEY_HEADER]: yield* keyOf('board') },
          });
          expect(keyed.seen?.headers[CALLER_HEADER]).toBe('board');
          const stale = yield* seen(`${at.http}/x`, {
            headers: { [KEY_HEADER]: 'old-key' },
          });
          expect(stale.status).toBe(200);
          expect(stale.seen?.headers[CALLER_HEADER]).toBeUndefined();
          expect(JSON.stringify(stale.seen?.headers)).not.toContain('old-key');
        }),
      ),
    30_000,
  );

  it(
    'answers any origin’s preflight, and passes a plain OPTIONS on',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* headersRouted();
          const preflight = yield* Effect.promise(() =>
            fetch(`${at.http}/x`, {
              method: 'OPTIONS',
              headers: {
                origin: 'https://anyone.example',
                'access-control-request-method': 'PATCH',
                'access-control-request-headers': 'x-thing',
              },
            }),
          );
          expect(preflight.status).toBe(204);
          expect(preflight.headers.get('access-control-allow-origin')).toBe(
            'https://anyone.example',
          );
          expect(
            preflight.headers.get('access-control-allow-methods'),
          ).toContain('PATCH');
          expect(preflight.headers.get('access-control-allow-headers')).toBe(
            'x-thing',
          );
          const plain = yield* seen(`${at.http}/x`, { method: 'OPTIONS' });
          expect(plain.seen?.method).toBe('OPTIONS');
        }),
      ),
    30_000,
  );

  it(
    'opens a WebSocket to the Instance with no key',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* headersRouted();
          const message = yield* Effect.promise(() =>
            firstMessage(`${at.http.replace(/^http/, 'ws')}/live`),
          );
          expect(message.path).toBe('/http/live');
          expect(message.headers[CALLER_HEADER]).toBeUndefined();
        }),
      ),
    30_000,
  );

  it(
    'refuses a path that climbs out, an Instance it does not run, and one starting',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* headersRouted();
          for (const path of ['/../rpc', '/%2e%2e/rpc', '/a%2F..%2F..%2Frpc'])
            expect(
              (yield* rawGet(
                at.port,
                `${pluginHttpPath('headers', 'default')}${path}`,
              )).status,
              path,
            ).toBe(404);
          expect(
            (yield* rawGet(at.port, `${pluginHttpPath('notes', 'default')}/x`))
              .status,
          ).toBe(404);
          const free = yield* Effect.orDie((yield* Plugins).port);
          const starting = yield* routed(
            () => ({
              'echo/default': { hash: 'a'.repeat(64), route: 'starting' },
              'echo/work': {
                hash: 'a'.repeat(64),
                route: { port: free, token: 't' },
              },
            }),
            join(folder(), 'computer.sock'),
          );
          for (const name of ['default', 'work'])
            expect(
              (yield* rawGet(
                starting.port,
                `${pluginHttpPath('echo', name)}/x`,
              )).status,
            ).toBe(503);
        }),
      ),
    30_000,
  );
});

describe('the origins a Computer takes calls from', () => {
  it('takes a Plugin page of any stage and any Computer by default', () => {
    const allowed = allowsOrigin(DEFAULT_ORIGINS);
    for (const origin of [
      'https://todos-plugin.kishore.app',
      'https://pr12-todos-plugin.kishore.app',
      'https://notes--0a1b2c3d4e-plugin.kishore.app',
      'https://demo-notes--0a1b2c3d4e-plugin.kishore.computer',
    ])
      expect(allowed(origin), origin).toBe(true);
    expect(allowed('https://todos-plugin.kishore.app.evil.example')).toBe(
      false,
    );
  });

  it(
    'lets a page send its key and its trace headers',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const preflight = yield* Effect.promise(() =>
            fetch(at.http, {
              method: 'OPTIONS',
              headers: {
                origin: PAGE_ORIGIN,
                'access-control-request-method': 'POST',
                'access-control-request-headers': `${KEY_HEADER}, traceparent, b3`,
              },
            }),
          );
          expect(preflight.status).toBe(204);
          expect(preflight.headers.get('access-control-allow-origin')).toBe(
            PAGE_ORIGIN,
          );
          const allowed =
            preflight.headers.get('access-control-allow-headers') ?? '';
          for (const header of [KEY_HEADER, 'traceparent', 'b3'])
            expect(allowed).toContain(header);
        }),
      ),
    30_000,
  );
});

describe('an Instance and the Host API', () => {
  it(
    'says what it is starting on, then that it is ready',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const echo = yield* started(host, yield* releaseFile('echo.mjs'));
          expect(echo.told).toEqual([
            { _tag: 'Line', text: 'finding its notes', kind: 'success' },
            { _tag: 'Ready' },
          ]);
        }),
      ),
    30_000,
  );

  it(
    'says why it failed when it cannot run, and logs it',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const failing = yield* started(
            host,
            yield* releaseFile('failing.mjs'),
          );
          expect(failing.told).toEqual([
            { _tag: 'Line', text: 'reading its config', kind: 'success' },
            { _tag: 'Failed', why: 'its config file is missing' },
          ]);
          expect((yield* failing.running.exited).log).toContain(
            'no config at ~/.echo',
          );
        }),
      ),
    30_000,
  );

  it(
    'keeps its data across a new Release in the same data folder',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const data = join(folder(), 'data');
          const remember = (salt: string, text: string) =>
            Effect.scoped(
              Effect.gen(function* () {
                const release = packageOf('echo.mjs', salt);
                const { file } = yield* Effect.orDie(
                  (yield* Plugins).release({
                    plugin: 'echo',
                    release: { ...release, minConnect: '0.0.0' },
                    runner: 'process',
                  }),
                );
                const echo = yield* started(host, file, { data });
                const router = yield* routed(
                  () => ({
                    'echo/default': {
                      hash: release.hash,
                      route: { port: echo.port, token: echo.token },
                    },
                  }),
                  join(folder(), 'computer.sock'),
                );
                const client = yield* overHttp(
                  `http://127.0.0.1:${router.port}${pluginPath('echo', 'default', release.hash)}`,
                  'first-key',
                );
                return yield* client.remember({ text });
              }),
            );
          expect(yield* remember('', 'first')).toEqual(['first']);
          expect(yield* remember('// v2\n', 'second')).toEqual([
            'first',
            'second',
          ]);
        }),
      ),
    60_000,
  );

  it(
    'reads what a Package uses from its plugin.json, and nothing when it says nothing',
    () =>
      live(
        Effect.gen(function* () {
          const plugins = yield* Plugins;
          const board = packageOf('echo.mjs', '// board\n', 'board', ['echo']);
          const used = yield* Effect.orDie(
            plugins.release({
              plugin: 'board',
              release: { ...board, minConnect: '0.0.0' },
              runner: 'process',
            }),
          );
          expect(used.uses).toEqual(['echo']);
          const echo = packageOf('echo.mjs');
          const plain = yield* Effect.orDie(
            plugins.release({
              plugin: 'echo',
              release: { ...echo, minConnect: '0.0.0' },
              runner: 'process',
            }),
          );
          expect(plain.uses).toEqual([]);
        }),
      ),
    30_000,
  );

  it(
    'refuses a local Package that changed since it was listed',
    () =>
      live(
        Effect.gen(function* () {
          const real = packageOf('echo.mjs');
          const refused = yield* Effect.flip(
            (yield* Plugins).release({
              plugin: 'echo',
              release: { hash: 'b'.repeat(64), url: real.url, minConnect: '0' },
              runner: 'process',
            }),
          );
          expect(refused.why).toMatch(/changed in the registry/);
        }),
      ),
    30_000,
  );

  it(
    'fetches an official Package from its registry once, checks it, and runs it from the cache',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const official = packageOf('echo.mjs', '// official\n', 'todos');
          const registry = yield* servedRegistry(official.folder);
          const plugins = yield* Plugins;
          const { file } = yield* Effect.orDie(
            plugins.release({
              plugin: 'todos',
              release: { ...official, url: registry.url, minConnect: '0.0.0' },
              runner: 'process',
            }),
          );
          expect(file).toMatch(
            new RegExp(`packages/${official.hash}/server.mjs$`),
          );
          expect(registry.asked).toEqual([
            `/registry/packages/${official.hash}/plugin.json`,
            `/registry/packages/${official.hash}/server.mjs`,
          ]);
          yield* Effect.orDie(
            plugins.release({
              plugin: 'todos',
              release: { ...official, url: registry.url, minConnect: '0.0.0' },
              runner: 'process',
            }),
          );
          expect(registry.asked).toHaveLength(2);
          const echo = yield* started(host, file);
          expect(echo.told.at(-1)).toEqual({ _tag: 'Ready' });
          const refused = yield* Effect.flip(
            plugins.release({
              plugin: 'todos',
              release: {
                hash: 'b'.repeat(64),
                url: registry.url,
                minConnect: '0.0.0',
              },
              runner: 'process',
            }),
          );
          expect(refused.why).toMatch(/is not the Package asked for/);
        }),
      ),
    30_000,
  );

  it(
    'streams the Directory to a known token, and refuses any other',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          host.told.set('known', []);
          const known = yield* hostOver(host.port, 'known');
          expect(yield* Stream.runHead(known.Directory())).toMatchObject({
            value: DIRECTORY,
          });
          yield* known.SetStatus({ status: { _tag: 'Ready' } });
          expect(host.told.get('known')).toEqual([{ _tag: 'Ready' }]);
          const stranger = yield* hostOver(host.port, 'stranger');
          expect(
            yield* Effect.flip(
              stranger.SetStatus({ status: { _tag: 'Ready' } }),
            ),
          ).toBeInstanceOf(UnknownToken);
        }),
      ),
    30_000,
  );

  it('runs from its source, with no download, when KE_PLUGIN_SOURCES has it', async () => {
    const top = folder();
    const sources = join(top, 'apps', 'connect', 'plugins');
    const src = join(sources, 'echo', 'src');
    mkdirSync(src, { recursive: true });
    writeFileSync(
      join(top, 'tsconfig.json'),
      JSON.stringify({ extends: REPO_TSCONFIG }),
    );
    writeFileSync(
      join(sources, 'echo', 'package.json'),
      JSON.stringify({ type: 'module' }),
    );
    writeFileSync(
      join(src, 'server.ts'),
      `export { echoServer as default } from ${JSON.stringify(ECHO)};\n`,
    );
    const options = process.env['NODE_OPTIONS'];
    process.env[SOURCES_ENV] = sources;
    process.env['NODE_OPTIONS'] = `${options} --import=tsx`;
    try {
      await live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const { file } = yield* Effect.orDie(
            (yield* Plugins).release({
              plugin: 'echo',
              release: {
                hash: 'c'.repeat(64),
                url: 'https://nowhere.test/echo.mjs',
                minConnect: '0.0.0',
              },
              runner: 'process',
            }),
          );
          const echo = yield* started(host, file);
          expect(echo.told.at(-1)).toEqual({ _tag: 'Ready' });
        }),
      );
    } finally {
      delete process.env[SOURCES_ENV];
      process.env['NODE_OPTIONS'] = options;
    }
  }, 60_000);
});

describe.skipIf(!dockerUp)('an Instance under Docker', () => {
  it(
    'tells the Host API it is ready from inside its container, and answers through the router',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const entry = join(root, 'entry.mjs');
          writeFileSync(
            entry,
            `import { serve } from ${JSON.stringify(fileURLToPath(import.meta.resolve('@kestack/connect-plugin/node')))};\nimport { echoServer } from ${JSON.stringify(ECHO)};\nserve(echoServer);\n`,
          );
          const bundle = join(root, 'echo.mjs');
          esbuildOfTsx.buildSync({
            entryPoints: [entry],
            bundle: true,
            platform: 'node',
            format: 'esm',
            target: 'node24',
            conditions: ['@kestack/source'],
            tsconfig: REPO_TSCONFIG,
            logLevel: 'error',
            banner: {
              js: "import { createRequire as requireFor } from 'node:module'; const require = requireFor(import.meta.url);",
            },
            outfile: bundle,
          });
          const host = yield* hosted;
          const echo = yield* started(host, bundle, { runner: 'docker' });
          expect(echo.told).toEqual([
            { _tag: 'Line', text: 'finding its notes', kind: 'success' },
            { _tag: 'Ready' },
          ]);
          const hash = 'd'.repeat(64);
          const router = yield* routed(
            () => ({
              'echo/default': {
                hash,
                route: { port: echo.port, token: echo.token },
              },
            }),
            join(folder(), 'computer.sock'),
          );
          const client = yield* overSocket(
            `ws://127.0.0.1:${router.port}${pluginPath('echo', 'default', hash)}`,
            'first-key',
          );
          expect(yield* client.remember({ text: 'in docker' })).toEqual([
            'in docker',
          ]);
        }),
      ),
    300_000,
  );
});
