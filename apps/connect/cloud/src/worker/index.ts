import type { Principal } from '@kestack/auth-toolkit';
import { auth, verify, type AuthOptions } from '@kestack/auth-toolkit/server';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  type D1SQLiteConfig,
  type D1Statement,
  makeD1SQLite,
} from '@kestack/std-toolkit/db/sqlite/d1';
import type { AuthInfo } from '@kestack/connect-protocol/heartbeat';
import {
  allowsOrigin,
  pageOfHost,
  placeOfConnect,
} from '@kestack/connect-protocol/forward';
import { MCP_PATH } from '@kestack/connect-protocol/heartbeat';
import { MCPS_PATH } from '@kestack/connect-protocol/hub';
import type { PluginSource } from '@kestack/connect-protocol/package';
import { apiOver } from './api/index.js';
import { cloudTable, storeOver } from './db/index.js';
import { doorOver, mcpOver } from './door/index.js';

export { cloudTable };

const notFound = () => new Response('Not found', { status: 404 });

export const serveOver = (options: ServeOptions) => {
  const table = SQLite.bind(cloudTable, {
    database: options.driver,
    mode: 'persistent',
  }).layer;
  const store = storeOver(table, options.official);
  const api = apiOver({
    store,
    guard: options.guard,
    authInfo: options.authInfo,
    origins: options.origins,
    minCli: options.minCli ?? null,
  });
  const door = doorOver({
    store: {
      computers: store.computers.list,
      plugins: store.plugins.list,
    },
    whoIs: options.whoIs,
    fetch: options.fetch ?? ((input, init) => fetch(input, init)),
    now: options.now ?? Date.now,
  });
  const mcp = mcpOver({
    store: {
      computers: store.computers.list,
      plugins: store.plugins.list,
      userOfToken: store.tokens.userOf,
    },
    fetch: options.fetch ?? ((input, init) => fetch(input, init)),
    now: options.now ?? Date.now,
  });
  const allowed = allowsOrigin(options.origins);
  return (request: Request, hub: Hub = () => Promise.resolve(notFound())) => {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '');
    const page = pageOfHost(url.hostname);
    if (page !== null)
      return page.stage !== options.stage || !allowed(url.origin)
        ? Promise.resolve(notFound())
        : pathname === MCP_PATH
          ? mcp.plugin(request, page)
          : door(request, page);
    const place = placeOfConnect(url.hostname);
    if (place !== null && place.stage === options.stage) {
      if (pathname === MCP_PATH) return mcp.all(request, place);
      if (pathname === MCPS_PATH) return mcp.links(request, place);
    }
    return Promise.resolve(api(request) ?? hub(request));
  };
};

export const serve = <Statement extends D1Statement<Statement>>(options: {
  readonly auth: AuthOptions;
  readonly origins: ReadonlyArray<string>;
  readonly database: D1SQLiteConfig<Statement>['database'];
  readonly official: ReadonlyMap<string, PluginSource>;
  readonly stage: string | null;
  readonly minCli?: string;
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
  readonly whoIs: (request: Request) => Promise<Principal | null>;
  readonly authInfo: AuthInfo;
  readonly origins: ReadonlyArray<string>;
  readonly driver: SQLiteDriver;
  readonly official: ReadonlyMap<string, PluginSource>;
  readonly stage: string | null;
  readonly minCli?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
}

export type Hub = (request: Request) => Promise<Response>;
