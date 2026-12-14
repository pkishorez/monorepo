import type { Principal } from '@kestack/auth-toolkit';
import { auth, verify, type AuthOptions } from '@kestack/auth-toolkit/server';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  type D1SQLiteConfig,
  type D1Statement,
  makeD1SQLite,
} from '@kestack/std-toolkit/db/sqlite/d1';
import type { AuthInfo } from '@kestack/connect-protocol/heartbeat';
import type { BundleFile } from '@kestack/connect-protocol/forward';
import {
  allowsOrigin,
  pageOfHost,
  placeOfConnect,
} from '@kestack/connect-protocol/forward';
import { MCP_PATH } from '@kestack/connect-protocol/heartbeat';
import type { ReleaseList } from '@kestack/connect-protocol/releases';
import { apiOver } from './api/index.js';
import { hubBundleOver } from './hub-bundle/index.js';
import { fromPhone, phoneOriginOf } from './phone.js';
import { cloudTable, storeOver } from './db/index.js';
import { HUB_LIVE_PATH } from '@kestack/connect-protocol/live';
import {
  doorOver,
  hubAgentsOver,
  hubLiveOver,
  isHubAgentsPath,
  mcpOver,
  nudgeOver,
  restartOver,
} from './door/index.js';

export { cloudTable };

const notFound = () => new Response('Not found', { status: 404 });

const APP_SHELL_PATH = '/_kabuki/shell';

const RELEASES_PATH = '/releases/';

export const serveOver = (options: ServeOptions) => {
  const table = SQLite.bind(cloudTable, {
    database: options.driver,
    mode: 'persistent',
  }).layer;
  const store = storeOver(table);
  const fetched: typeof globalThis.fetch =
    options.fetch ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;
  const releases = options.releases ?? [];
  const api = apiOver({
    store,
    guard: options.guard,
    authInfo: options.authInfo,
    origins: options.origins,
    minCli: options.minCli ?? null,
    releases,
    restart: restartOver({ fetch: fetched, now }),
    nudge: nudgeOver({ fetch: fetched, now }),
  });
  const hubLive = hubLiveOver({
    computers: store.computers.list,
    whoIs: options.whoIs,
    fetch: fetched,
    now,
  });
  const hubAgents = hubAgentsOver({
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
    releases,
  });
  const mcp = mcpOver({
    store: {
      computers: store.computers.list,
      plugins: store.plugins.list,
    },
    fetch: fetched,
    now,
  });
  const file: HubFiles['file'] =
    options.hub?.file ?? (() => Promise.resolve(null));
  const hubBundle = hubBundleOver({ files: options.hub?.files ?? [], file });
  const release = (request: Request, pathname: string) =>
    request.method === 'GET' || request.method === 'HEAD'
      ? file(pathname.slice(1), request).then((found) => found ?? notFound())
      : Promise.resolve(notFound());
  const allowed = allowsOrigin(options.origins);
  const answer =
    (hub: Hub) =>
    (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const pathname = url.pathname.replace(/\/+$/, '');
      const page = pageOfHost(url.hostname);
      if (page !== null)
        return page.stage !== options.stage || !allowed(url.origin)
          ? Promise.resolve(notFound())
          : door(request, page);
      if (pathname.startsWith(HUB_LIVE_PATH)) return hubLive(request);
      if (isHubAgentsPath(pathname)) return hubAgents(request);
      if (pathname.startsWith(RELEASES_PATH)) return release(request, pathname);
      return Promise.resolve(
        api(request) ??
          hubBundle(request, () =>
            hub(new Request(new URL(APP_SHELL_PATH, request.url))),
          ) ??
          hub(request),
      );
    };
  return (request: Request, hub: Hub = () => Promise.resolve(notFound())) => {
    const url = new URL(request.url);
    const place = placeOfConnect(url.hostname);
    if (
      place !== null &&
      place.stage === options.stage &&
      url.pathname.replace(/\/+$/, '') === MCP_PATH
    )
      return mcp(request);
    const phone = phoneOriginOf(request);
    return phone === null
      ? answer(hub)(request)
      : fromPhone(request, phone, answer(hub));
  };
};

export const serve = <Statement extends D1Statement<Statement>>(options: {
  readonly auth: AuthOptions;
  readonly origins: ReadonlyArray<string>;
  readonly database: D1SQLiteConfig<Statement>['database'];
  readonly stage: string | null;
  readonly minCli?: string;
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
  readonly whoIs: (request: Request) => Promise<Principal | null>;
  readonly authInfo: AuthInfo;
  readonly origins: ReadonlyArray<string>;
  readonly driver: SQLiteDriver;
  readonly stage: string | null;
  readonly minCli?: string;
  readonly linkKey: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
  readonly hub?: HubFiles;
  readonly releases?: ReleaseList;
}

export interface HubFiles {
  readonly files: ReadonlyArray<BundleFile>;
  readonly file: (path: string, request: Request) => Promise<Response | null>;
}

export type Hub = (request: Request) => Promise<Response>;
