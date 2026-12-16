import { Effect, Layer } from 'effect';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import { FetchHttpClient } from 'effect/http';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeGuard } from '@kestack/auth-toolkit/fake';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  versionedClient,
  type VersionGap,
} from '@kestack/rpc-toolkit/rpc/version-gap';
import {
  CONTRACTS_HEADER,
  HEARTBEAT_PATH,
  HeartbeatApi,
  type Report,
  VERSION_HEADER,
  writeContracts,
} from '@kestack/connect-cloud-contract/heartbeat';
import {
  type PluginSource,
  sourceText,
} from '@kestack/connect-plugin-contract/shared';
import { HUB_PATH, HubApi } from '@kestack/connect-cloud-contract/hub';
import type {
  CliRelease,
  ReleaseList,
} from '@kestack/connect-cloud-contract/releases';
import { storeOver } from './db/index.js';
import { cloudTable, type Hub, type HubFiles, serveOver } from './index.js';

export const CLOUD = 'https://connect.kishore.test';
export const SITE = 'https://connect.kishore.test';
export const MIN_CLI = '0.0.9';

export const TODOS: PluginSource = {
  _tag: 'GitHub',
  owner: 'pkishorez',
  repo: 'monorepo',
  plugin: 'todos',
};

export const driver = makeNodeSQLite({ path: ':memory:' });

export const setUp = () =>
  Effect.runPromise(
    SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).setup,
  );

let users = 0;
export const signIn = (name: string) => {
  const id = `${name}-${++users}`;
  return {
    id,
    cookie: `session=${id}`,
    bearer: `Bearer device-${id}`,
    principal: {
      kind: 'session',
      user: { id, name, email: `${id}@demo.test` },
      session: { id: `s-${id}` },
    } as unknown as Principal,
  };
};
export type User = ReturnType<typeof signIn>;

const known = new Map<string, Principal>();

export const tunnels: Array<{
  readonly url: string;
  readonly request: Request;
}> = [];

export const answering = new Map<
  string,
  (request: Request) => Promise<Response>
>();

const tunnel = async (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  const computer = answering.get(new URL(request.url).hostname);
  if (computer !== undefined) return computer(request);
  tunnels.push({ url: request.url, request });
  if (new URL(request.url).hostname.startsWith('down'))
    throw new Error('no answer');
  return new Response(`from ${new URL(request.url).hostname}`, {
    headers: { 'set-cookie': 'stolen=1', 'x-from': 'computer' },
  });
};

export let now = Date.now();
export const LINK_KEY = 'cloud-link-key';

export const setNow = (at: number) => {
  now = at;
};

export const cloudAs = (
  user: User | null,
  options: {
    readonly minCli?: string;
    readonly newestCli?: string;
    readonly cliRelease?: CliRelease;
    readonly hub?: HubFiles;
    readonly releases?: ReleaseList;
  } = {
    minCli: MIN_CLI,
  },
) => {
  if (user !== null) {
    known.set(user.cookie, user.principal);
    known.set(user.bearer, user.principal);
  }
  const serve = serveOver({
    guard: fakeGuard.rpc({ as: user?.principal ?? null }),
    whoIs: async (request) =>
      known.get(request.headers.get('cookie') ?? '') ??
      known.get(request.headers.get('authorization') ?? '') ??
      null,
    authInfo: { url: 'https://auth.test' },
    driver,
    linkKey: LINK_KEY,
    fetch: tunnel,
    now: () => now,
    ...(options.minCli === undefined ? {} : { minCli: options.minCli }),
    ...(options.hub === undefined ? {} : { hub: options.hub }),
    ...(options.releases === undefined ? {} : { releases: options.releases }),
    ...(options.newestCli === undefined
      ? {}
      : { newestCli: options.newestCli }),
    ...(options.cliRelease === undefined
      ? {}
      : { cliRelease: options.cliRelease }),
  });
  return (request: Request, hub?: Hub) => serve(request, hub);
};

type HubCalls = RpcClient.FromGroup<
  typeof HubApi,
  RpcClientError.RpcClientError | VersionGap
>;

type Calls = HubCalls &
  RpcClient.FromGroup<
    typeof HeartbeatApi,
    RpcClientError.RpcClientError | VersionGap
  > & { readonly hub: HubCalls };

export const callOn = <A, E>(
  answer: (request: Request) => Promise<Response>,
  program: (cloud: Calls) => Effect.Effect<A, E>,
  options: {
    readonly origin?: string;
    readonly version?: string;
    readonly contracts?: Readonly<Record<string, number>>;
  } = {},
) => {
  const { origin, version = MIN_CLI, contracts } = options;
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    if (origin !== undefined) request.headers.set('origin', origin);
    return answer(request);
  };
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const hubProtocol = yield* Layer.build(
          client(HubApi, { url: `${CLOUD}${HUB_PATH}` }),
        );
        const hub: HubCalls = yield* Effect.provideContext(
          versionedClient(HubApi),
          hubProtocol,
        );
        const protocol = yield* Layer.build(
          client(HeartbeatApi, {
            url: `${CLOUD}${HEARTBEAT_PATH}`,
            headers: {
              [VERSION_HEADER]: version,
              ...(contracts === undefined
                ? {}
                : { [CONTRACTS_HEADER]: writeContracts(contracts) }),
            },
          }),
        );
        const heartbeat = yield* Effect.provideContext(
          versionedClient(HeartbeatApi),
          protocol,
        );
        return yield* program({ ...hub, ...heartbeat, hub });
      }),
    ).pipe(
      Effect.provideService(
        FetchHttpClient.Fetch,
        fetch as typeof globalThis.fetch,
      ),
    ),
  );
};

export const as = <A, E>(
  user: User | null,
  program: (cloud: Calls) => Effect.Effect<A, E>,
  origin?: string,
) => callOn(cloudAs(user), program, origin === undefined ? {} : { origin });

const store = storeOver(
  SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).layer,
);

export const runningAll = async <A, E>(
  user: User,
  program: (cloud: Calls) => Effect.Effect<A, E>,
) => {
  const before = await Effect.runPromise(store.computers.list(user.id));
  const first = await as(user, program);
  const joined = (await Effect.runPromise(store.computers.list(user.id)))
    .map(({ id }) => id)
    .filter((id) => !before.some((known) => known.id === id));
  if (joined.length === 0) return first;
  const list = await Effect.runPromise(store.plugins.list(user.id));
  for (const computer of joined)
    for (const { name } of list)
      await Effect.runPromise(
        store.plugins.turnOn(user.id, name, computer, null),
      );
  return as(user, program);
};

export const official = (user: User, name: string) =>
  Effect.runPromise(store.plugins.install(user.id, name, [], null));

export const reportOf = (
  id: string,
  options: {
    readonly name?: string;
    readonly versions?: Record<string, string>;
    readonly ready?: ReadonlyArray<string>;
    readonly titles?: Record<string, string>;
    readonly reach?: ReadonlyArray<string>;
    readonly kind?: Report['kind'];
  } = {},
): Report => {
  const { versions = {}, ready = [], titles = {}, reach = [] } = options;
  const named = [
    ...new Set([...ready, ...Object.keys(versions), ...Object.keys(titles)]),
  ];
  return {
    id,
    name: options.name ?? 'laptop',
    key: `key-${id}`,
    version: MIN_CLI,
    kind: options.kind ?? null,
    plugins: Object.fromEntries(
      named.map((plugin) => [
        plugin,
        {
          version: versions[plugin] ?? '',
          title: titles[plugin] ?? plugin,
          ...(reach.includes(plugin) ? { reach: 'all' as const } : {}),
          status: ready.includes(plugin)
            ? { _tag: 'Ready' as const }
            : { _tag: 'Starting' as const, line: null },
          update: null,
        },
      ]),
    ),
    url: `https://${id}.tunnel.test`,
  };
};

export const signInWithTodos = async (name: string) => {
  const user = signIn(name);
  await as(user, (m) =>
    m.AddPlugin({ source: sourceText(TODOS), computer: null }),
  );
  return user;
};
