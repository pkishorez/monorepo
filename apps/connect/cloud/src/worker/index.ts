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
import { apiOver } from './api/index.js';
import { cloudTable, storeOver } from './db/index.js';
import { HUB_LIVE_PATH } from '@kestack/connect-protocol/live';
import {
  doorOver,
  hubLiveOver,
  mcpOver,
  nudgeOver,
  restartOver,
} from './door/index.js';

export { cloudTable };

const notFound = () => new Response('Not found', { status: 404 });

export const serveOver = (options: ServeOptions) => {
  const table = SQLite.bind(cloudTable, {
    database: options.driver,
    mode: 'persistent',
  }).layer;
  const store = storeOver(table);
  const fetched: typeof globalThis.fetch =
    options.fetch ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;
  const api = apiOver({
    store,
    guard: options.guard,
    authInfo: options.authInfo,
    origins: options.origins,
    minCli: options.minCli ?? null,
    restart: restartOver({ fetch: fetched, now }),
    nudge: nudgeOver({ fetch: fetched, now }),
  });
  const hubLive = hubLiveOver({
    computers: store.computers.list,
    whoIs: options.whoIs,
    fetch: fetched,
    now,
  });
  const door = doorOver({
    store: {
      computers: store.computers.list,
      plugins: store.plugins.list,
    },
    whoIs: options.whoIs,
    fetch: fetched,
    now,
    linkKey: options.linkKey,
  });
  const mcp = mcpOver({
    store: {
      computers: store.computers.list,
      plugins: store.plugins.list,
    },
    fetch: fetched,
    now,
  });
  const allowed = allowsOrigin(options.origins);
  return (request: Request, hub: Hub = () => Promise.resolve(notFound())) => {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '');
    const page = pageOfHost(url.hostname);
    if (page !== null)
      return page.stage !== options.stage || !allowed(url.origin)
        ? Promise.resolve(notFound())
        : door(request, page);
    const place = placeOfConnect(url.hostname);
    if (
      place !== null &&
      place.stage === options.stage &&
      pathname === MCP_PATH
    )
      return mcp(request);
    if (pathname.startsWith(HUB_LIVE_PATH)) return hubLive(request);
    return Promise.resolve(api(request) ?? hub(request));
  };
};

export const serve = <Statement extends D1Statement<Statement>>(options: {
  readonly auth: AuthOptions;
  readonly origins: ReadonlyArray<string>;
  readonly database: D1SQLiteConfig<Statement>['database'];
  readonly stage: string | null;
  readonly minCli?: string;
  readonly linkKey: string;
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
  readonly stage: string | null;
  readonly minCli?: string;
  readonly linkKey: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
}

export type Hub = (request: Request) => Promise<Response>;
