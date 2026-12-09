import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Context, Effect, Layer, type Scope, Stream } from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServer,
} from 'effect/http';
import { RpcClient, RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DESCRIBE_FLAG,
  type Directory,
  HOST_PATH,
  HostApi,
  type HostStatus,
  PluginEnv,
  TOKEN_HEADER,
  UnknownToken,
} from '../../contract/host/index.js';
import { CALLER_HEADER } from '../../contract/link/index.js';
import { SampleApi } from './fixtures/sample.js';

const TOKEN = 'the-token';
const SAMPLE = fileURLToPath(new URL('./fixtures/sample.mjs', import.meta.url));
const BROKEN = fileURLToPath(new URL('./fixtures/broken.mjs', import.meta.url));
const DIRECTORY: Directory = { computers: [] };

const folders: Array<string> = [];
const children: Array<ChildProcess> = [];
afterEach(() => {
  for (const child of children.splice(0)) child.kill('SIGKILL');
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createNetServer().listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });

const fakeHost = Effect.gen(function* () {
  const told: Array<HostStatus> = [];
  const known = (headers: Readonly<Record<string, string | undefined>>) =>
    headers[TOKEN_HEADER] === TOKEN;
  const handlers = HostApi.toLayer({
    SetStatus: ({ status }, { headers }) =>
      known(headers)
        ? Effect.sync(() => void told.push(status))
        : Effect.fail(new UnknownToken()),
    Directory: (_, { headers }) =>
      known(headers)
        ? Stream.concat(Stream.make(DIRECTORY), Stream.never)
        : Stream.fail(new UnknownToken()),
  });
  const context = yield* Layer.build(
    HttpRouter.serve(
      RpcServer.layerHttp({
        group: HostApi,
        path: HOST_PATH,
        protocol: 'http',
      }).pipe(Layer.provide([handlers, RpcSerialization.layerNdjson])),
      { disableLogger: true },
    ).pipe(
      Layer.provideMerge(
        NodeHttpServer.layer(createServer, { port: 0, host: '127.0.0.1' }),
      ),
    ),
  );
  const address = Context.get(context, HttpServer.HttpServer).address;
  const port = 'port' in address ? address.port : 0;
  return { told, url: `http://127.0.0.1:${port}` };
});

const run = (fixture: string, connectUrl: string, port: number) => {
  const data = mkdtempSync(join(tmpdir(), 'plugin-data-'));
  folders.push(data);
  const output: Array<string> = [];
  const child = spawn(
    process.execPath,
    ['--conditions=@kestack/source', fixture],
    {
      env: {
        ...process.env,
        [PluginEnv.listen]: `127.0.0.1:${port}`,
        [PluginEnv.data]: data,
        [PluginEnv.assets]: '/plugin-assets/c1/sample/default',
        [PluginEnv.connectUrl]: connectUrl,
        [PluginEnv.connectToken]: TOKEN,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  children.push(child);
  child.stdout?.on('data', (chunk) => output.push(String(chunk)));
  child.stderr?.on('data', (chunk) => output.push(String(chunk)));
  const exited = new Promise<number | null>((resolve) =>
    child.once('exit', (code) => resolve(code)),
  );
  return { data, output, exited };
};

const until = async (check: () => boolean, within = 20_000) => {
  const deadline = Date.now() + within;
  while (!check()) {
    if (Date.now() > deadline) throw new Error('timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

const sampleAt = (at: string) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolHttp({
        url: `${at}/rpc`,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.setHeader(TOKEN_HEADER, TOKEN),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
    return yield* RpcClient.make(SampleApi).pipe(
      Effect.provideContext(protocol),
    );
  });

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('a Plugin Server run by node on its five variables', () => {
  it(
    'sets its Status, serves /rpc and /http behind its token and keeps its table in PLUGIN_DATA',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost;
          const port = yield* Effect.promise(freePort);
          const sample = run(SAMPLE, host.url, port);
          yield* Effect.promise(() =>
            until(() => host.told.some(({ _tag }) => _tag === 'Ready')),
          );
          expect(host.told).toEqual([
            { _tag: 'Line', text: 'opening its notes', kind: 'success' },
            { _tag: 'Ready' },
          ]);

          const at = `http://127.0.0.1:${port}`;
          const refused = yield* Effect.promise(() =>
            fetch(`${at}/rpc`, { method: 'POST', body: '' }),
          );
          expect(refused.status).toBe(401);
          const wrong = yield* Effect.promise(() =>
            fetch(`${at}/mcp`, {
              method: 'POST',
              headers: { [TOKEN_HEADER]: 'another' },
              body: '',
            }),
          );
          expect(wrong.status).toBe(401);

          const client = yield* sampleAt(at);
          expect(yield* client.Echo({ text: 'hi' })).toBe('hi');
          yield* client.Remember({ text: 'milk' });
          const remembered = yield* client.Remember({ text: 'eggs' });
          expect([...remembered].sort()).toEqual(['eggs', 'milk']);
          expect(existsSync(join(sample.data, 'plugin.db'))).toBe(true);
          expect(existsSync(join(sample.data, 'assets'))).toBe(true);
          writeFileSync(join(sample.data, 'assets', 'note.txt'), 'hello');
          const asset = yield* Effect.promise(() =>
            fetch(`${at}/assets/note.txt`, {
              headers: { [TOKEN_HEADER]: TOKEN },
            }),
          );
          expect(asset.headers.get('content-type')).toContain('text/plain');
          expect(yield* Effect.promise(() => asset.text())).toBe('hello');
          const unsigned = yield* Effect.promise(() =>
            fetch(`${at}/assets/note.txt`),
          );
          expect(unsigned.status).toBe(401);
          const hello = yield* Effect.promise(() =>
            fetch(`${at}/http/hello`, {
              headers: { [TOKEN_HEADER]: TOKEN, [CALLER_HEADER]: 'board' },
            }),
          );
          expect(yield* Effect.promise(() => hello.text())).toBe('hello board');
          const unsignedHttp = yield* Effect.promise(() =>
            fetch(`${at}/http/hello`),
          );
          expect(unsignedHttp.status).toBe(401);
          const first = yield* Stream.runHead(client.Directory());
          expect(first).toMatchObject({ _tag: 'Some', value: DIRECTORY });
        }),
      ),
    30_000,
  );

  it(
    'sets its Status failed, with why, and exits when it cannot start',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost;
          const port = yield* Effect.promise(freePort);
          const broken = run(BROKEN, host.url, port);
          expect(yield* Effect.promise(() => broken.exited)).toBe(1);
          expect(host.told).toEqual([
            { _tag: 'Line', text: 'reading its config', kind: 'success' },
            { _tag: 'Failed', why: 'its config file is missing' },
          ]);
        }),
      ),
    30_000,
  );

  it('describes its Plugin Contract when asked, without serving', async () => {
    const child = spawn(
      process.execPath,
      ['--conditions=@kestack/source', SAMPLE, DESCRIBE_FLAG],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    children.push(child);
    const chunks: Array<string> = [];
    child.stdout?.on('data', (chunk) => chunks.push(String(chunk)));
    const code = await new Promise((resolve) => child.once('exit', resolve));
    expect(code).toBe(0);
    const { tables, ...described } = JSON.parse(chunks.join(''));
    expect(described).toEqual({
      name: 'sample',
      title: 'Sample',
      about: 'Says back what it is told, and remembers notes.',
      mcp: true,
      uses: [],
    });
    expect(
      tables.map((table: { logicalName: string }) => table.logicalName),
    ).toEqual(['notes']);
  }, 30_000);
});
