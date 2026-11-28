import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Exit, Layer, Queue, Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, describe, expect, it } from 'vitest';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { client as socketClient } from '@kestack/rpc-toolkit/rpc/websocket';
import {
  COMPUTER_PATH,
  KEY_HEADER,
  keyProtocols,
  mismatchOf,
  pluginPath,
} from '../http/link/contract/index.js';
import { ComputerApi } from '../server/rpc/computer/contract/index.js';
import type {
  Directory,
  PluginSelf,
} from '../server/rpc/host/contract/index.js';
import { Computer } from '../services/computer/contract/index.js';
import { layer as computerLayer } from '../services/computer/real/index.js';
import { Downloads } from '../services/downloads/contract/index.js';
import { layer as downloadsLayer } from '../services/downloads/real/index.js';
import { Host } from '../services/host/contract/index.js';
import { layer as hostLayer } from '../services/host/real/index.js';
import { layer as locksLayer } from '../services/locks/real/index.js';
import {
  type PluginEvent,
  type PluginRun,
  Plugins,
} from '../services/plugins/contract/index.js';
import {
  layer as pluginsLayer,
  SOURCES_ENV,
} from '../services/plugins/real/index.js';
import { Server } from '../services/server/contract/index.js';
import { layer as serverLayer } from '../services/server/real/index.js';
import { Echo } from './fixtures/echo.js';
import { cleanUp, folder, releaseOf } from './fixtures/releases.js';

afterEach(cleanUp);

process.env['NODE_OPTIONS'] = [
  process.env['NODE_OPTIONS'],
  '--conditions=@kestack/source',
]
  .filter(Boolean)
  .join(' ');

const ORIGINS = ['https://*.kishore.app'];

const REPO_TSCONFIG = fileURLToPath(
  new URL('../../../../../tsconfig.json', import.meta.url),
);

const ECHO = fileURLToPath(new URL('./fixtures/echo.ts', import.meta.url));

const services = (cache: string) =>
  Layer.mergeAll(pluginsLayer, serverLayer, computerLayer, hostLayer).pipe(
    Layer.provideMerge(downloadsLayer(cache)),
    Layer.provideMerge(locksLayer),
  );

const runOf = (
  root: string,
  release: { readonly hash: string; readonly url: string },
  name = 'echo',
) => ({
  name,
  release,
  folders: {
    data: join(root, 'data', name),
    state: join(root, 'state', name),
    cache: join(root, 'cache', name),
  },
  socket: join(root, `${name}.sock`),
  host: join(root, `${name}.host.sock`),
  logFile: join(root, 'state', `${name}.log`),
});

const started = (run: PluginRun) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const seen = yield* Queue.unbounded<PluginEvent>();
    yield* plugins.start(run).pipe(
      Stream.runForEach((event) => Queue.offer(seen, event)),
      Effect.forkScoped,
    );
    const events: Array<PluginEvent> = [];
    while (true) {
      const event = yield* Queue.take(seen);
      events.push(event);
      if (event._tag === 'Ready' || event._tag === 'Failed') return events;
    }
  });

const failureOf = (events: ReadonlyArray<PluginEvent>) => {
  const last = events.at(-1);
  if (last?._tag !== 'Failed') throw new Error('it did not fail');
  return last;
};

const linked = Effect.gen(function* () {
  const root = folder();
  const echo = releaseOf('echo.mjs');
  const run = runOf(root, echo);
  const events = yield* started(run);
  const computer = join(root, 'computer.sock');
  yield* (yield* Computer).answer(computer, {
    reportNow: Effect.void,
    statuses: Stream.succeed({ echo: { state: 'Ready', detail: null } }),
    logFile: () => Effect.succeed(run.logFile),
    restart: () => Effect.void,
  });
  let keys: ReadonlyArray<string> = ['first-key'];
  const server = yield* Server;
  const port = yield* server.listen({
    port: 0,
    origins: ORIGINS,
    keys: () => keys,
    computer: () => computer,
    route: (name, hash) =>
      name !== 'echo'
        ? null
        : hash === echo.hash
          ? { socket: run.socket }
          : { running: echo.hash },
  });
  return {
    port,
    echo,
    root,
    run,
    events,
    rotate: (...next: ReadonlyArray<string>) => {
      keys = next;
    },
    http: `http://127.0.0.1:${port}${pluginPath('echo', echo.hash)}`,
    ws: `ws://127.0.0.1:${port}${pluginPath('echo', echo.hash)}`,
  };
});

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

const closeOf = (url: string, protocols: ReadonlyArray<string>) =>
  new Promise<{ code: number; reason: string }>((resolve) => {
    const socket = new WebSocket(url, [...protocols]);
    socket.addEventListener('close', (event) =>
      resolve({ code: event.code, reason: event.reason }),
    );
  });

const live = <A, E>(
  effect: Effect.Effect<
    A,
    E,
    Plugins | Server | Downloads | Computer | Host | Scope.Scope
  >,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const cache = folder();
        const context = yield* Layer.build(services(cache));
        return yield* effect.pipe(Effect.provideContext(context));
      }),
    ),
  );

describe('a call through the Connection to a Plugin', () => {
  it(
    'reaches the Plugin over HTTP with the key in its header',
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
    'reaches the Plugin over a WebSocket with the key as a subprotocol',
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
          const socket = yield* overSocket(at.ws, 'first-key');
          expect(yield* socket.echo({ text: 'grace' })).toBe('grace');
          at.rotate('second-key');
          const refused = yield* Effect.promise(() =>
            fetch(at.http, {
              method: 'POST',
              body: '',
              headers: { [KEY_HEADER]: 'first-key' },
            }),
          );
          expect(refused.status).toBe(401);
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
          const none = yield* Effect.promise(() =>
            fetch(at.http, { method: 'POST', body: '' }),
          );
          expect(none.status).toBe(401);
          const old = yield* Effect.promise(() =>
            fetch(at.http, {
              method: 'POST',
              body: '',
              headers: { [KEY_HEADER]: 'old-key' },
            }),
          );
          expect(old.status).toBe(401);
        }),
      ),
    30_000,
  );

  it(
    'says which Release runs when asked for another one',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const other = `http://127.0.0.1:${at.port}${pluginPath('echo', 'f'.repeat(64))}`;
          const answered = yield* Effect.promise(() =>
            fetch(other, {
              method: 'POST',
              body: '',
              headers: { [KEY_HEADER]: 'first-key' },
            }),
          );
          expect(answered.status).toBe(409);
          expect(yield* Effect.promise(() => answered.json())).toMatchObject({
            running: at.echo.hash,
          });
          const closed = yield* Effect.promise(() =>
            closeOf(other.replace('http', 'ws'), keyProtocols('first-key')),
          );
          expect(mismatchOf(closed)).toEqual({ running: at.echo.hash });
        }),
      ),
    30_000,
  );

  it(
    'answers 404 for a Plugin it does not run, and any other path',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const headers = { [KEY_HEADER]: 'first-key' };
          const unknown = yield* Effect.promise(() =>
            fetch(
              `http://127.0.0.1:${at.port}${pluginPath('notes', at.echo.hash)}`,
              { method: 'POST', body: '', headers },
            ),
          );
          expect(unknown.status).toBe(404);
          const other = yield* Effect.promise(() =>
            fetch(`http://127.0.0.1:${at.port}/echo/static/index.html`, {
              headers,
            }),
          );
          expect(other.status).toBe(404);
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
          const foreign = yield* Effect.promise(() =>
            fetch(at.http, {
              method: 'POST',
              body: '',
              headers: {
                origin: 'https://evil.example',
                [KEY_HEADER]: 'first-key',
              },
            }),
          );
          expect(foreign.status).toBe(403);
        }),
      ),
    30_000,
  );
  it(
    'passes /rpc to the Computer API, not to a Plugin',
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
            value: { echo: { state: 'Ready', detail: null } },
          });
          const lines = yield* computer.Log({ plugin: 'echo' });
          expect(Array.isArray(lines)).toBe(true);
          const refused = yield* Effect.promise(() =>
            fetch(`http://127.0.0.1:${at.port}${COMPUTER_PATH}`, {
              method: 'POST',
              body: '',
            }),
          );
          expect(refused.status).toBe(401);
        }),
      ),
    30_000,
  );

  it(
    'passes /plugins/<name>/<sha>/mcp to the Plugin’s MCP',
    () =>
      live(
        Effect.gen(function* () {
          const at = yield* linked;
          const url = `http://127.0.0.1:${at.port}${pluginPath('echo', at.echo.hash, 'mcp')}`;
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
});

describe('a Plugin process', () => {
  it(
    'keeps its data across a restart of a new Release',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const server = yield* Server;
          let release = releaseOf('echo.mjs');
          const run = () => runOf(root, release);
          const port = yield* server.listen({
            port: 0,
            origins: [],
            keys: () => ['k'],
            computer: () => join(root, 'computer.sock'),
            route: () => ({ socket: run().socket }),
          });
          const remember = (text: string) =>
            Effect.scoped(
              Effect.gen(function* () {
                yield* started(run());
                const echo = yield* overHttp(
                  `http://127.0.0.1:${port}${pluginPath('echo', release.hash)}`,
                  'k',
                );
                return yield* echo.remember({ text });
              }),
            );
          expect(yield* remember('first')).toEqual(['first']);
          release = releaseOf('echo.mjs', '// v2\n');
          expect(yield* remember('second')).toEqual(['first', 'second']);
        }),
      ),
    60_000,
  );

  it(
    'never shows the Plugin the key',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const run = runOf(root, releaseOf('headers.mjs'), 'headers');
          yield* started(run);
          const port = yield* (yield* Server).listen({
            port: 0,
            origins: [],
            keys: () => ['secret'],
            computer: () => join(root, 'computer.sock'),
            route: () => ({ socket: run.socket }),
          });
          const answered = yield* Effect.promise(() =>
            fetch(
              `http://127.0.0.1:${port}${pluginPath('headers', run.release.hash)}?x=1`,
              {
                method: 'POST',
                body: '{}',
                headers: { [KEY_HEADER]: 'secret' },
              },
            ).then((response) => response.json()),
          );
          expect(answered.path).toBe('/rpc?x=1');
          expect(JSON.stringify(answered.headers)).not.toContain('secret');
        }),
      ),
    30_000,
  );

  it(
    'answers 503 while the Plugin is not listening yet',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const port = yield* (yield* Server).listen({
            port: 0,
            origins: [],
            keys: () => ['k'],
            computer: () => join(root, 'computer.sock'),
            route: () => ({ socket: join(root, 'nobody.sock') }),
          });
          const answered = yield* Effect.promise(() =>
            fetch(
              `http://127.0.0.1:${port}${pluginPath('echo', 'a'.repeat(64))}`,
              {
                method: 'POST',
                body: '',
                headers: { [KEY_HEADER]: 'k' },
              },
            ),
          );
          expect(answered.status).toBe(503);
        }),
      ),
    30_000,
  );

  it(
    'fails to start, with its last lines, when it exits before it is ready',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const failed = failureOf(
            yield* started(runOf(root, releaseOf('crash.mjs'), 'crash')),
          );
          expect(failed.why).toBe('crash exited with 3');
          expect(failed.log).toEqual(
            expect.arrayContaining(['starting up', 'cannot read the config']),
          );
        }),
      ),
    30_000,
  );

  it(
    'refuses a file that is not the Release asked for',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const real = releaseOf('echo.mjs');
          const events = yield* started(
            runOf(root, { hash: 'b'.repeat(64), url: real.url }),
          );
          expect(events).toHaveLength(1);
          expect(failureOf(events).why).toMatch(/is not the Plugin asked for/);
        }),
      ),
    30_000,
  );

  it(
    'stops the process when its Scope closes',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const run = runOf(root, releaseOf('echo.mjs'));
          const server = yield* Server;
          const port = yield* server.listen({
            port: 0,
            origins: [],
            keys: () => ['k'],
            computer: () => join(root, 'computer.sock'),
            route: () => ({ socket: run.socket }),
          });
          yield* Effect.scoped(started(run));
          const answered = yield* Effect.promise(() =>
            fetch(
              `http://127.0.0.1:${port}${pluginPath('echo', run.release.hash)}`,
              {
                method: 'POST',
                body: '',
                headers: { [KEY_HEADER]: 'k' },
              },
            ),
          );
          expect(answered.status).toBe(503);
        }),
      ),
    30_000,
  );

  it(
    'says each step it is on, then that it is ready',
    () =>
      live(
        Effect.gen(function* () {
          const events = yield* started(runOf(folder(), releaseOf('echo.mjs')));
          expect(events).toEqual([
            { _tag: 'Downloaded' },
            { _tag: 'Step', step: 'finding its notes' },
            { _tag: 'Ready' },
          ]);
        }),
      ),
    30_000,
  );

  it(
    'is Failed with the reason it gives when it says it cannot run',
    () =>
      live(
        Effect.gen(function* () {
          const events = yield* started(
            runOf(folder(), releaseOf('failing.mjs'), 'failing'),
          );
          expect(events.slice(0, 2)).toEqual([
            { _tag: 'Downloaded' },
            { _tag: 'Step', step: 'reading its config' },
          ]);
          const failed = failureOf(events);
          expect(failed.why).toBe('its config file is missing');
          expect(failed.log).toContain('no config at ~/.echo');
        }),
      ),
    30_000,
  );

  it('runs from its source, with no download, when KE_PLUGIN_SOURCES has it', async () => {
    const top = folder();
    const sources = join(top, 'apps', 'connect', 'plugins');
    const server = join(sources, 'echo', 'src', 'server');
    mkdirSync(server, { recursive: true });
    writeFileSync(
      join(top, 'tsconfig.json'),
      JSON.stringify({ extends: REPO_TSCONFIG }),
    );
    writeFileSync(
      join(server, 'main.ts'),
      `import { runEcho } from ${JSON.stringify(ECHO)};\nrunEcho();\n`,
    );
    process.env[SOURCES_ENV] = sources;
    try {
      await live(
        Effect.gen(function* () {
          const events = yield* started(
            runOf(folder(), {
              hash: 'c'.repeat(64),
              url: 'https://nowhere.test/echo.mjs',
            }),
          );
          expect(events.at(-1)).toEqual({ _tag: 'Ready' });
        }),
      );
    } finally {
      delete process.env[SOURCES_ENV];
    }
  }, 60_000);
});

const directoryAt = (url: string, key: string, hash: string): Directory => ({
  computers: [
    {
      id: 'connection-1',
      name: 'Ada-MacBook',
      isSelf: true,
      reachable: true,
      lastSeen: 1,
      url,
      key,
      plugins: [
        {
          name: 'echo',
          hash,
          about: 'Says back what it is told.',
          mcp: true,
          status: { state: 'Ready', detail: null },
          rpcUrl: `${url}${pluginPath('echo', hash)}`,
          mcpUrl: `${url}${pluginPath('echo', hash, 'mcp')}`,
        },
      ],
    },
  ],
});

describe('the Host API', () => {
  it(
    'tells a Plugin who it is and every Computer, and again once its Host server is back',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const run = runOf(root, releaseOf('echo.mjs'));
          const self: PluginSelf = {
            computer: { id: 'connection-1', name: 'Ada-MacBook' },
            plugin: { name: 'echo', hash: run.release.hash },
          };
          const first = directoryAt('https://a.test', 'k1', run.release.hash);
          const second = directoryAt('https://b.test', 'k2', run.release.hash);
          const host = yield* Host;
          const answering = (directory: Directory) =>
            Effect.gen(function* () {
              const scope = yield* Scope.make();
              yield* host
                .answer(run.host, {
                  self: Effect.succeed(self),
                  directory: Stream.concat(
                    Stream.succeed(directory),
                    Stream.never,
                  ),
                })
                .pipe(Effect.provideService(Scope.Scope, scope));
              return scope;
            });
          const once = yield* answering(first);
          yield* started(run);
          const port = yield* (yield* Server).listen({
            port: 0,
            origins: [],
            keys: () => ['k'],
            computer: () => join(root, 'computer.sock'),
            route: () => ({ socket: run.socket }),
          });
          const echo = yield* overHttp(
            `http://127.0.0.1:${port}${pluginPath('echo', run.release.hash)}`,
            'k',
          );
          expect(yield* echo.self()).toEqual(self);
          const seen = yield* Queue.unbounded<Directory>();
          yield* echo.directory().pipe(
            Stream.runForEach((directory) => Queue.offer(seen, directory)),
            Effect.forkScoped,
          );
          expect(yield* Queue.take(seen)).toEqual(first);
          yield* Scope.close(once, Exit.void);
          yield* answering(second);
          expect(yield* Queue.take(seen)).toEqual(second);
        }),
      ),
    30_000,
  );

  it(
    'runs a Plugin started with no Host socket, failing only its calls to the Host API',
    () =>
      live(
        Effect.gen(function* () {
          const root = folder();
          const run = { ...runOf(root, releaseOf('echo.mjs')), host: '' };
          expect((yield* started(run)).at(-1)?._tag).toBe('Ready');
          const port = yield* (yield* Server).listen({
            port: 0,
            origins: [],
            keys: () => ['k'],
            computer: () => join(root, 'computer.sock'),
            route: () => ({ socket: run.socket }),
          });
          const echo = yield* overHttp(
            `http://127.0.0.1:${port}${pluginPath('echo', run.release.hash)}`,
            'k',
          );
          expect(yield* echo.echo({ text: 'hi' })).toBe('hi');
          expect(Exit.isFailure(yield* Effect.exit(echo.self()))).toBe(true);
        }),
      ),
    30_000,
  );
});
