import { type ChildProcess, spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Layer, Schedule } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import {
  KabukiSession,
  dialSessions,
  kabukiRoutes,
  remote,
} from '@kestack/devtools-kabuki/devtools';
import type { Node } from '@kestack/devtools-kabuki/devtools';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeGuard } from '@kestack/auth-toolkit/fake';
import { APP_PATH, AppApi } from '@kestack/connect-cloud/app';
import {
  cloudTable,
  memoryBucket,
  serveOver,
} from '@kestack/connect-cloud/server';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { createHash } from 'node:crypto';
import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { OUTDATED_EXIT } from '../../cli/src/commands/index.ts';
import { computerFolders } from '../../cli/src/folders/index.ts';
import { KEY_HEADER, pluginPath } from '@kestack/connect-plugin/link';
import { CLOUDFLARED_FILE } from '../../cli/src/services/cloudflared/real/index.ts';
import { Echo } from '../../cli/src/tests/fixtures/echo.ts';
import { cleanUp, packageOf } from '../../cli/src/tests/fixtures/versions.ts';

const ROOT = fileURLToPath(new URL('../../cli/', import.meta.url));
const KE_CONNECT = fileURLToPath(
  new URL('../../cli/src/tests/fixtures/ke-connect.ts', import.meta.url),
);
const TUNNEL = 'https://e2e-test.trycloudflare.com';
const EMAIL = 'dev@kestack.test';

let home: string;
let runtime: string;
let authWorker: Server;
let authUrl: string;
let registry: { readonly server: Server; readonly url: string };
let deviceCodes = 0;
const children: Array<ChildProcess> = [];
const versions = {
  echo: packageOf('echo.mjs', '', 'echo'),
  notes: packageOf('echo.mjs', '// notes\n', 'notes'),
};

const startRegistry = async () => {
  const folders = new Map(
    Object.values(versions).map(({ hash, folder }) => [hash, folder]),
  );
  const server = createServer((request, response) => {
    const [hash = '', file = ''] = (request.url ?? '')
      .replace('/registry/packages/', '')
      .split('/');
    const folder = folders.get(hash);
    if (folder === undefined || !existsSync(join(folder, file))) {
      response.writeHead(404);
      return response.end();
    }
    response.writeHead(200);
    response.end(readFileSync(join(folder, file)));
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  return {
    server,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
  };
};

const versionOf = (name: keyof typeof versions) => ({
  hash: versions[name].hash,
  url: registry.url,
});

const env = () => ({
  ...process.env,
  NODE_OPTIONS: [process.env['NODE_OPTIONS'], '--conditions=@kestack/source']
    .filter(Boolean)
    .join(' '),
  XDG_DATA_HOME: join(home, 'share'),
  XDG_CACHE_HOME: join(home, 'cache'),
  XDG_RUNTIME_DIR: runtime,
});

const where = () => ({
  env: env(),
  platform: process.platform,
  home,
  tmp: tmpdir(),
});

const fakeCloudflared = () => {
  const binary = join(
    home,
    'cache',
    'kestack',
    'connect',
    'downloads',
    CLOUDFLARED_FILE,
  );
  mkdirSync(dirname(binary), { recursive: true });
  writeFileSync(
    binary,
    [
      '#!/bin/sh',
      `echo "INF |  ${TUNNEL}  |"`,
      'echo "INF Registered tunnel connection connIndex=0 connection=12345678-1234-4123-8123-123456789abc event=0 ip=198.41.200.1 location=e2e protocol=http2"',
      'exec sleep 3600',
      '',
    ].join('\n'),
  );
  chmodSync(binary, 0o755);
};

const fakeToken = `local.${Buffer.from(JSON.stringify({ id: EMAIL, email: EMAIL, name: 'dev' })).toString('base64url')}`;

const startAuthWorker = async () => {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://x').pathname.replace(
      '/api/auth',
      '',
    );
    const answer = (body: unknown) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    request.resume();
    request.on('end', () => {
      switch (path) {
        case '/device/code':
          deviceCodes++;
          return answer({
            device_code: 'dc',
            user_code: 'ABCD-EFGH',
            verification_uri: `${authUrl}/device`,
            verification_uri_complete: `${authUrl}/device?user_code=ABCD-EFGH`,
            interval: 0,
          });
        case '/device/token':
          return answer({ access_token: fakeToken, token_type: 'Bearer' });
        case '/get-session':
          return answer(
            request.headers.authorization === `Bearer ${fakeToken}`
              ? {
                  user: { id: EMAIL, email: EMAIL, name: 'dev' },
                  session: { token: fakeToken },
                }
              : null,
          );
        default:
          return answer({ success: true });
      }
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  return {
    server,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
  };
};

const about = {
  minCli: '0.0.0',
  about: 'Says back what it is told.',
  mcp: true,
};

const startCloud = async (minCli?: string) => {
  const driver = makeNodeSQLite({ path: ':memory:' });
  await Effect.runPromise(
    SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).setup,
  );
  const answer = serveOver({
    guard: fakeGuard.rpc(),
    authInfo: { url: authUrl },
    origins: [],
    driver,
    official: {
      echo: { ...versionOf('echo'), ...about, enabledByDefault: true },
      notes: { ...versionOf('notes'), ...about, enabledByDefault: false },
    },
    packages: memoryBucket(),
    ...(minCli === undefined ? {} : { minCli }),
  });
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

const app = <A, E>(
  cloud: string,
  use: (api: RpcClient.FromGroup<typeof AppApi>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const context = yield* Layer.build(
          httpClient(AppApi, {
            url: `${cloud}${APP_PATH}`,
            headers: { authorization: `Bearer ${fakeToken}` },
          }),
        );
        const api = yield* versionedClient(AppApi).pipe(
          Effect.provideContext(context),
        );
        return yield* use(api as never);
      }),
    ),
  );

const echoAt = (
  port: number,
  key: string,
  name: keyof typeof versions = 'echo',
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const context = yield* Layer.build(
          httpClient(Echo, {
            url: `http://127.0.0.1:${port}${pluginPath(name, versions[name].hash)}`,
            headers: { [KEY_HEADER]: key },
          }),
        );
        const echo = yield* RpcClient.make(Echo).pipe(
          Effect.provideContext(context),
        );
        return yield* echo.remember({ text: name });
      }),
    ).pipe(Effect.timeout('10 seconds')),
  );

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createNetServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

const keConnect = (args: ReadonlyArray<string>) => {
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', KE_CONNECT, ...args],
    {
      cwd: ROOT,
      env: env(),
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  children.push(child);
  let output = '';
  child.stdout?.on('data', (chunk: Buffer) => (output += chunk.toString()));
  child.stderr?.on('data', (chunk: Buffer) => (output += chunk.toString()));
  const exited = new Promise<number | null>((resolve) =>
    child.once('exit', (code) => resolve(code)),
  );
  return { child, output: () => output, exited };
};

const runToEnd = async (args: ReadonlyArray<string>) => {
  const run = keConnect(args);
  const code = await run.exited;
  return { code, output: run.output() };
};

const theConnection = (cloud: string, notKey?: string) =>
  vi.waitFor(
    async () => {
      const listed = await app(cloud, (api) => api.List());
      const [only] = listed;
      if (only === undefined || only.url === null || only.key === notKey)
        throw new Error('not reported yet');
      return only;
    },
    { timeout: 60_000, interval: 250 },
  );

const treeOf = (node: Node): ReadonlyArray<string> => [
  `${node.actor}${node.key === undefined ? '' : ` ${node.key}`}: ${node.state}`,
  ...node.children.flatMap(treeOf),
];

const devtoolsAt = (port: number) =>
  Layer.build(
    HttpRouter.serve(
      kabukiRoutes({ origins: [] }).pipe(
        Layer.provide(
          McpServer.layerHttp({
            name: 'devtools',
            version: '0.0.0',
            path: '/mcp',
            protocols: [McpProtocol.v2025_06_18],
          }),
        ),
      ),
      {
        disableLogger: true,
        disableListenLog: true,
      },
    ).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port,
          disablePreemptiveShutdown: true,
        }),
      ),
    ),
  );

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), 'kc2-e2e-'));
  runtime = mkdtempSync('/tmp/kc2-run-');
  fakeCloudflared();
  ({ server: authWorker, url: authUrl } = await startAuthWorker());
  registry = await startRegistry();
});

afterAll(async () => {
  for (const child of children)
    if (child.exitCode === null) child.kill('SIGKILL');
  authWorker.closeAllConnections();
  await new Promise((resolve) => authWorker.close(resolve));
  registry.server.closeAllConnections();
  await new Promise((resolve) => registry.server.close(resolve));
  cleanUp();
  rmSync(home, { recursive: true, force: true });
  rmSync(runtime, { recursive: true, force: true });
});

const sha256 = (bytes: string) =>
  createHash('sha256').update(bytes).digest('hex');

const diaryEntry = (broken: boolean) =>
  broken
    ? EntityESchema.make('Entry', 'id', { text: Schema.Finite }).build()
    : EntityESchema.make('Entry', 'id', { text: Schema.String }).build();

const builtDiary = (broken: boolean, about: string) => {
  const definition = StdTable.define('diary').primary('pk', 'sk').build();
  const entries = definition
    .entity(diaryEntry(broken))
    .primary({ pk: ['id'] })
    .build();
  const tables = JSON.stringify([
    Effect.runSync(
      TableSnapshot.serialize(
        TableSnapshot.capture(StdTable.make(definition, { entries })),
      ),
    ),
  ]);
  const server = `export default ${JSON.stringify(about)};\n`;
  const folder = mkdtempSync(join(home, 'diary-'));
  writeFileSync(join(folder, 'server.mjs'), server);
  writeFileSync(join(folder, 'tables.json'), tables);
  writeFileSync(
    join(folder, 'plugin.json'),
    JSON.stringify({
      name: 'diary',
      about,
      mcp: false,
      minCli: '0.0.7',
      files: { 'server.mjs': sha256(server), 'tables.json': sha256(tables) },
    }),
  );
  return folder;
};

describe('the CLI, end to end', () => {
  it('signs in, opens its tunnel, reports, runs what Cloud turns on, and stops', async () => {
    const cloud = await startCloud();
    const port = await freePort();
    const serving = keConnect([
      'serve',
      'e2e',
      '--cloud',
      cloud.url,
      '--port',
      String(port),
      '--heartbeat',
      '1',
    ]);

    const connection = await theConnection(cloud.url);
    expect(connection).toMatchObject({ url: TUNNEL, outdated: false });
    expect(connection.plugins).toMatchObject([
      {
        plugin: 'echo',
        runner: 'process',
        running: true,
        hash: versions.echo.hash,
      },
    ]);
    expect(deviceCodes).toBe(1);

    const remembered = await vi.waitFor(() => echoAt(port, connection.key), {
      timeout: 30_000,
      interval: 250,
    });
    expect(remembered).toEqual(['echo']);

    const again = await runToEnd(['serve', 'e2e', '--cloud', cloud.url]);
    expect(again.code).toBe(0);
    expect(again.output).toContain(`e2e is already running at ${TUNNEL}`);

    const listed = await runToEnd(['list']);
    expect(listed.output).toMatch(new RegExp(`e2e\\trunning\\t${TUNNEL}`));

    await app(cloud.url, (api) =>
      api.TurnOn({ id: connection.id, plugin: 'notes', runner: 'process' }),
    );
    await vi.waitFor(() => echoAt(port, connection.key, 'notes'), {
      timeout: 30_000,
      interval: 250,
    });

    await app(cloud.url, (api) =>
      api.TurnOff({ id: connection.id, plugin: 'echo' }),
    );
    await vi.waitFor(
      async () => {
        const answered = await fetch(
          `http://127.0.0.1:${port}${pluginPath('echo', versions.echo.hash)}`,
          {
            method: 'POST',
            body: '',
            headers: { [KEY_HEADER]: connection.key },
          },
        );
        expect(answered.status).toBe(404);
      },
      { timeout: 30_000, interval: 250 },
    );

    const stopped = await runToEnd(['stop', 'e2e']);
    expect(stopped.output).toContain('Stopped e2e');
    expect(await serving.exited).toBe(0);

    const restarted = keConnect([
      'serve',
      'e2e',
      '--cloud',
      cloud.url,
      '--port',
      String(port),
      '--heartbeat',
      '1',
    ]);
    const same = await theConnection(cloud.url, connection.key);
    expect(same.id).toBe(connection.id);
    expect(deviceCodes).toBe(1);
    expect(
      await vi.waitFor(() => echoAt(port, same.key, 'notes'), {
        timeout: 30_000,
        interval: 250,
      }),
    ).toEqual(['notes', 'notes']);

    await app(cloud.url, (api) => api.Remove({ id: connection.id }));
    expect(await restarted.exited).toBe(1);
    expect(restarted.output()).toContain('e2e was removed in the Hub');

    const own = computerFolders('e2e', where());
    expect(
      readFileSync(join(own.plugins, 'notes', 'plugin.log'), 'utf8'),
    ).not.toBe('');
    const removed = await runToEnd(['remove', 'e2e']);
    expect(removed.code).toBe(0);
    expect(removed.output).toContain(
      `its Plugins' data is kept in ${own.plugins}`,
    );
    expect(existsSync(own.db)).toBe(false);
    expect(existsSync(join(own.plugins, 'notes', 'data', 'plugin.db'))).toBe(
      true,
    );
    const deleted = await runToEnd(['remove', '--delete-data', 'e2e']);
    expect(deleted.code).toBe(0);
    expect(existsSync(own.home)).toBe(false);

    await new Promise((resolve) => cloud.server.close(resolve));
  }, 180_000);

  it('shows its live Kabuki tree in DevTools while it serves', async () => {
    const cloud = await startCloud();
    const devtools = await freePort();
    const serving = keConnect([
      'serve',
      'shown',
      '--cloud',
      cloud.url,
      '--heartbeat',
      '1',
      '--devtools',
      `http://127.0.0.1:${devtools}`,
    ]);
    const expected = [
      'Connect: SignedIn',
      'Tunnel: Active',
      'Plugins: Single',
      `Plugin echo@${versions.echo.hash}#0: Ready`,
    ];
    const shown = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          yield* devtoolsAt(devtools);
          const sessions = yield* dialSessions(`http://127.0.0.1:${devtools}`);
          yield* sessions.list().pipe(
            Effect.repeat({
              until: (list) =>
                list.some((each) => each.name === 'ke-connect-shown'),
              schedule: Schedule.spaced('250 millis'),
            }),
            Effect.timeout('60 seconds'),
          );
          const session = yield* KabukiSession.pipe(
            Effect.provideContext(
              yield* Layer.build(
                remote(`http://127.0.0.1:${devtools}`, 'ke-connect-shown'),
              ),
            ),
          );
          return yield* session.step({}).pipe(
            Effect.map(({ tree }) => treeOf(tree)),
            Effect.repeat({
              until: (tree) =>
                JSON.stringify(tree) === JSON.stringify(expected),
              schedule: Schedule.spaced('250 millis'),
            }),
            Effect.timeout('60 seconds'),
          );
        }),
      ),
    );
    expect(shown).toEqual(expected);
    const stopped = await runToEnd(['stop', 'shown']);
    expect(stopped.output).toContain('Stopped shown');
    expect(await serving.exited).toBe(0);
    await new Promise((resolve) => cloud.server.close(resolve));
  }, 120_000);

  it('exits with its own code, saying why, when Cloud finds it too old', async () => {
    const cloud = await startCloud('99.0.0');
    const run = await runToEnd([
      'serve',
      'old',
      '--cloud',
      cloud.url,
      '--heartbeat',
      '1',
    ]);
    console.log(run.output);
    expect(run.code).toBe(OUTDATED_EXIT);
    expect(run.output).toContain('is older than Cloud accepts (99.0.0)');
    await new Promise((resolve) => cloud.server.close(resolve));
  }, 120_000);

  it('uploads a Version, refuses one that breaks its tables, then forces it', async () => {
    const cloud = await startCloud();
    const signedIn = ['--name', 'uploads', '--cloud', cloud.url];
    const codes = deviceCodes;
    const first = await runToEnd([
      'upload',
      builtDiary(false, 'First.'),
      ...signedIn,
    ]);
    expect(first.code).toBe(0);
    expect(first.output).toMatch(/Uploaded diary as diary--[a-f0-9]{10}/);
    const broken = builtDiary(true, 'Broken.');
    const refused = await runToEnd(['upload', broken, ...signedIn]);
    expect(refused.code).toBe(1);
    expect(refused.output).toContain('table diary');
    expect(refused.output).toContain('--force');
    const forced = await runToEnd(['upload', broken, '--force', ...signedIn]);
    expect(forced.code).toBe(0);
    expect(forced.output).toContain('start afresh');
    expect(deviceCodes).toBe(codes + 1);
    const listed = await runToEnd(['yours', ...signedIn]);
    expect(listed.output).toMatch(
      /diary--[a-f0-9]{10}\s+diary\s+[a-f0-9]{12}\s+fresh/,
    );
    await new Promise((resolve) => cloud.server.close(resolve));
  }, 120_000);
});
