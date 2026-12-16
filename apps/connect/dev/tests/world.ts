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
import { Effect, Layer, Schema } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { vi } from 'vitest';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeGuard, fakeSignIn } from '@kestack/auth-toolkit/fake';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { CloudClient } from '@kestack/connect-hub/client';
import { cloudTable, serveOver } from '@kestack/connect-cloud/server';
import {
  CONTRACTS_HEADER,
  HEARTBEAT_PATH,
  HeartbeatApi,
  writeContracts,
} from '@kestack/connect-cloud-contract/heartbeat';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import type { Connection } from '@kestack/connect-cloud-contract/hub';
import {
  type Release,
  type ReleaseList,
  ReleaseListJson,
} from '@kestack/connect-cloud-contract/releases';
import {
  CLI_VERSION,
  type ComputerOptions,
  startComputer,
  type Where,
} from '@kestack/connect/testing';

export const ZONE = 'kishore.test';
export const CONNECT = `https://connect.${ZONE}`;
export const TODOS_FOLDER = fileURLToPath(
  new URL('../../plugins/todos', import.meta.url),
);

const BASE_TSCONFIG = fileURLToPath(
  new URL('../../../../tsconfig.base.json', import.meta.url),
);
const KE_CONNECT = fileURLToPath(
  new URL('../../cli/bin/ke-connect.mjs', import.meta.url),
);
const RELEASES = 'releases/';
const original = globalThis.fetch;

const base64url = (text: string) => Buffer.from(text).toString('base64url');

export interface Person {
  readonly name: string;
  readonly id: string;
  readonly cookie: string;
  readonly bearer: string;
  readonly principal: Principal;
}

export const personOf = (name: string): Person => {
  const principal = fakeSignIn(`${name}@kestack.test`, `browser-${name}`)!;
  const { id, email } = principal.user;
  return {
    name,
    id,
    cookie: `session=${name}`,
    bearer: `local.${base64url(JSON.stringify({ id, email, name }))}`,
    principal,
  };
};

export const DEV = personOf('dev');
export const GRACE = personOf('grace');
const PEOPLE = [DEV, GRACE];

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
  readonly contracts?: Readonly<Record<string, number>>;
  readonly newestCli?: string;
}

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
    if (answered.body === null) return response.end();
    for await (const chunk of answered.body) response.write(chunk);
    response.end();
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
        return json({ access_token: DEV.bearer, token_type: 'Bearer' });
      case '/get-session': {
        const person = PEOPLE.find(
          ({ bearer }) =>
            request.headers.get('authorization') === `Bearer ${bearer}`,
        );
        return json(
          person === undefined
            ? null
            : {
                user: person.principal.user,
                session: { token: person.bearer },
              },
        );
      }
      default:
        return json({ success: true });
    }
  };

export const freePort = () =>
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

const byCookie = (request: Request) => {
  const cookie = request.headers.get('cookie') ?? '';
  return PEOPLE.find((person) => cookie.includes(person.cookie)) ?? null;
};

const byBearer = (request: Request) => {
  const said = request.headers.get('authorization');
  return PEOPLE.find(({ bearer }) => said === `Bearer ${bearer}`) ?? null;
};

export const makeWorld = async (
  name: string,
  first: Deploy = { releases: [todosFrom(TODOS_FOLDER)] },
) => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), `kc-${name}-`)));
  const runtime = mkdtempSync(`/tmp/kc-${name}-`);
  const servers: Array<Server> = [];
  const stops: Array<() => Promise<void>> = [];
  const tunnels = new Map<string, number>();
  const down = new Set<string>();
  const lines = new Map<string, Set<AbortController>>();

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
    if (port === undefined || down.has(url.hostname))
      throw new Error(`no tunnel at ${url.hostname}`);
    const line = new AbortController();
    const open = lines.get(url.hostname) ?? new Set();
    lines.set(url.hostname, open.add(line));
    return original(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
      method: request.method,
      headers: request.headers,
      signal: AbortSignal.any([request.signal, line.signal]),
      ...(await bodyOf(request)),
    });
  };
  const cut = (host: string) => {
    down.add(host);
    for (const line of lines.get(host) ?? []) line.abort();
    lines.delete(host);
  };

  const deployed = ({ releases, assets, contracts, newestCli }: Deploy) => {
    const workers = new Map<string, ReturnType<typeof serveOver>>();
    const workerAs = (person: Person | null) => {
      const key = person?.id ?? '';
      let found = workers.get(key);
      if (found === undefined)
        workers.set(
          key,
          (found = serveOver({
            guard:
              person === null
                ? fakeGuard.rpc()
                : fakeGuard.rpc({ as: person.principal }),
            whoIs: async (request) =>
              (byCookie(request) ?? byBearer(request))?.principal ?? null,
            authInfo: { url: authUrl },
            driver,
            linkKey: 'cloud-link-key',
            fetch: tunnel,
            releases,
            ...(contracts === undefined ? {} : { contracts }),
            ...(newestCli === undefined ? {} : { newestCli }),
            hub: {
              files: [],
              file: async (path) => {
                if (assets === undefined || !path.startsWith(RELEASES))
                  return null;
                const file = join(assets, basename(path));
                return existsSync(file)
                  ? new Response(new Uint8Array(readFileSync(file)))
                  : null;
              },
            },
          })),
        );
      return found;
    };
    return (request: Request) => workerAs(byCookie(request))(request);
  };
  let worker = deployed(first);
  const deploy = (next: Deploy) => {
    worker = deployed(next);
  };
  const answer: Answer = (request) => worker(request);
  const cloud = await listen(answer);
  servers.push(cloud.server);

  let signedInHere: Person | null = null;
  const browser = (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    if (new URL(request.url).origin !== CONNECT) return original(request);
    const expected = request.headers.get('expect-user');
    const person =
      PEOPLE.find(({ id }) => id === expected) ?? signedInHere ?? null;
    if (person !== null && request.headers.get('authorization') === null)
      request.headers.set('cookie', person.cookie);
    request.headers.set('origin', CONNECT);
    return answer(request);
  };
  vi.stubGlobal('fetch', browser);

  const env = {
    ...process.env,
    XDG_DATA_HOME: join(home, 'share'),
    XDG_CACHE_HOME: join(home, 'cache'),
    XDG_RUNTIME_DIR: runtime,
    KE_CONNECT_CLOUD: cloud.url,
  };
  const where: Where = { env, platform: process.platform, home };

  const hubApi = <A, E>(
    person: Person,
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
          request.headers.set('cookie', person.cookie);
          request.headers.set('origin', CONNECT);
          return answer(request);
        }) as typeof globalThis.fetch),
      ),
    );

  const computer = async (
    computerName: string,
    options: Pick<
      ComputerOptions,
      'build' | 'heartbeatEvery' | 'version' | 'contracts'
    > = {},
  ) => {
    const port = await freePort();
    const host = `${computerName}.trycloudflare.com`;
    const running = await startComputer({
      ...options,
      name: computerName,
      cloud: cloud.url,
      where,
      packages: join(home, 'packages'),
      port,
      tunnel: (opened) => {
        tunnels.set(host, opened);
        return `https://${host}`;
      },
      fetch: (input, init) =>
        new URL(new Request(input, init).url).hostname === '127.0.0.1'
          ? original(input, init)
          : Promise.reject(new Error('no network in tests')),
    });
    stops.push(running.stop);
    return {
      ...running,
      port,
      unplug: () => cut(host),
      plugBack: () => void down.delete(host),
    };
  };

  const connection = (
    check: (connection: Connection) => boolean = () => true,
    options: {
      readonly timeout?: number;
      readonly of?: string;
      readonly as?: Person;
    } = {},
  ) =>
    vi.waitFor(
      async () => {
        const only = (
          await hubApi(options.as ?? DEV, (each) => each.List())
        ).find(({ name }) =>
          options.of === undefined
            ? name !== STRANGER
            : name === `Testing ${options.of}`,
        );
        if (only === undefined || !check(only))
          throw new Error(`not yet: ${JSON.stringify(only?.plugins ?? null)}`);
        return only;
      },
      { timeout: options.timeout ?? 60_000, interval: 200 },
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
    vi.unstubAllGlobals();
    for (const stop of stops.splice(0)) await stop();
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
    signIn: (person: Person | null) => {
      signedInHere = person;
    },
    hubApi,
    hub: <A, E>(
      program: (hub: CloudClient['Service']) => Effect.Effect<A, E>,
    ) => hubApi(DEV, program),
    computer,
    connection,
    keConnect,
    close,
  };
};

export type World = Awaited<ReturnType<typeof makeWorld>>;

const STRANGER = 'stranger';

export const credentialOf = (world: World, plugin: string, person = DEV) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const protocol = yield* Layer.build(
        client(HeartbeatApi, {
          url: `${CONNECT}${HEARTBEAT_PATH}`,
          headers: { [CONTRACTS_HEADER]: writeContracts(CLI_CONTRACTS) },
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
        version: CLI_VERSION,
        kind: 'linux',
        url: 'https://stranger.trycloudflare.com',
        plugins: {
          [plugin]: {
            version: 'local-000000000000',
            title: plugin,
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
        request.headers.set('authorization', `Bearer ${person.bearer}`);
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
  bearer: string | null,
  body: Record<string, unknown>,
) =>
  world.answer(
    new Request(`${CONNECT}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-06-18',
        ...(bearer === null ? {} : { authorization: `Bearer ${bearer}` }),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...body }),
    }),
  );

export const mcpCall = async (
  world: World,
  bearer: string,
  name: string,
  args: Record<string, unknown>,
) =>
  (
    (await (
      await mcp(world, bearer, {
        method: 'tools/call',
        params: { name, arguments: args },
      })
    ).json()) as {
      result: { isError?: boolean; structuredContent?: unknown };
    }
  ).result;
