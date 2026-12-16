import { Effect } from 'effect';
import { auth, verify, type AuthOptions } from '@kestack/auth-toolkit/server';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  type D1SQLiteConfig,
  type D1Statement,
  makeD1SQLite,
} from '@kestack/std-toolkit/db/sqlite/d1';
import type { AuthInfo } from '@kestack/connect-cloud-contract/heartbeat';
import { MCP_PATH } from '@kestack/connect-cloud-contract/hub';
import type {
  CliRelease,
  ReleaseList,
} from '@kestack/connect-cloud-contract/releases';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import type { Generations } from '@kestack/connect-plugin-contract/package';
import { cloudTable, storeOver } from './db/index.js';
import {
  fromPhone,
  type Hub,
  type HubFiles,
  httpOver,
  phoneOriginOf,
  type WhoIs,
} from './http/index.js';
import { mcpOver } from './mcp/index.js';
import { rpcOver } from './rpc/index.js';
import {
  forwarderOver,
  newestFirst,
  reportedTitle,
  signerOver,
  titled,
} from './services/index.js';

export { cloudTable };

const notFound = () =>
  Promise.resolve(new Response('Not found', { status: 404 }));

export const serveOver = (options: ServeOptions) => {
  const store = storeOver(
    SQLite.bind(cloudTable, { database: options.driver, mode: 'persistent' })
      .layer,
  );
  const now = options.now ?? Date.now;
  const releases = options.releases ?? [];
  const newest = {
    releases,
    contracts: options.contracts ?? CLI_CONTRACTS,
    cli: options.newestCli ?? null,
  };
  const forwarder = forwarderOver({
    fetch: options.fetch ?? ((input, init) => fetch(input, init)),
    now,
    newest,
  });
  const signer = signerOver({ linkKey: options.linkKey, now });
  const rpc = rpcOver({
    store,
    guard: options.guard,
    authInfo: options.authInfo,
    minCli: options.minCli ?? null,
    newest,
    cliRelease: options.cliRelease ?? null,
    forwarder,
    signer,
  });
  const http = httpOver({
    store,
    whoIs: options.whoIs,
    forwarder,
    signer,
    hub: options.hub,
  });
  const mcp = mcpOver({
    store: { computers: store.computers.list, plugins: store.plugins.list },
    now,
    forwarding: {
      send: (computer, plugin, sent) =>
        computer.url === null
          ? Effect.fail(new Error(`${computer.id} has no Tunnel`))
          : forwarder.send({ ...computer, url: computer.url }, plugin, sent),
      newestFirst,
      online: forwarder.online,
      title: (computers, plugin) =>
        reportedTitle(computers, plugin) ?? titled(plugin),
    },
  });
  const answer =
    (hub: Hub) =>
    async (request: Request): Promise<Response> =>
      (await rpc(request)) ?? http(request, hub);
  return (request: Request, hub: Hub = notFound): Promise<Response> => {
    if (new URL(request.url).pathname.replace(/\/+$/, '') === MCP_PATH)
      return mcp(request);
    const phone = phoneOriginOf(request);
    return phone === null
      ? answer(hub)(request)
      : fromPhone(request, phone, answer(hub));
  };
};

export const serve = <Statement extends D1Statement<Statement>>(options: {
  readonly auth: AuthOptions;
  readonly database: D1SQLiteConfig<Statement>['database'];
  readonly minCli?: string;
  readonly newestCli?: string;
  readonly cliRelease?: CliRelease;
  readonly linkKey: string;
  readonly hub?: HubFiles;
  readonly releases?: ReleaseList;
}) => {
  const { auth: authOptions, database, ...rest } = options;
  return serveOver({
    ...rest,
    guard: auth.rpc(authOptions),
    whoIs: (request) => verify(request, authOptions),
    authInfo: { url: authOptions.url },
    driver: makeD1SQLite({ database }),
  });
};

export interface ServeOptions {
  readonly guard: ReturnType<typeof auth.rpc>;
  readonly whoIs: WhoIs;
  readonly authInfo: AuthInfo;
  readonly driver: SQLiteDriver;
  readonly minCli?: string;
  readonly newestCli?: string;
  readonly cliRelease?: CliRelease;
  readonly contracts?: Generations;
  readonly linkKey: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
  readonly hub?: HubFiles;
  readonly releases?: ReleaseList;
}

export type { Hub, HubFiles };
