import { Schema } from 'effect';
import start from 'virtual:kabuki-start/worker';
import { AUTH_PATH, Release } from '@kestack/connect/heartbeat';
import { PackageFiles, PluginUses } from '@kestack/connect-plugin';
import { allowsOrigin } from '@kestack/connect-plugin/link';
import {
  PAGE_HEADER,
  PAGE_PREFIX,
  pageOfHost,
  placeOfConnect,
  samePlace,
} from '@kestack/connect-plugin/page';
import { PACKAGES_PATH, REGISTRY_RPC_PATH } from '@kestack/connect-registry';
import { fromR2 } from '@kestack/connect-registry/bucket';
import { serve } from './server/index.js';
import { servePage } from './server/page/index.js';

interface Env {
  readonly AUTH_URL: string;
  readonly ALLOWED_ORIGINS: string;
  readonly CATALOG?: string;
  readonly MIN_CONNECT?: string;
  readonly DB: D1Database;
  readonly PLUGIN_PACKAGES?: R2Bucket;
  readonly COMMIT?: string;
  readonly DEPLOYED_AT?: string;
}

const CatalogJson = Schema.fromJsonString(
  Schema.Record(
    Schema.String,
    Schema.Struct({
      ...Release.fields,
      line: Schema.optionalKey(Schema.String),
      enabledByDefault: Schema.Boolean,
      about: Schema.String,
      mcp: Schema.Boolean,
      title: Schema.optionalKey(Schema.String),
      uses: Schema.optionalKey(PluginUses),
      files: Schema.optionalKey(PackageFiles),
    }),
  ),
);

let served: ((request: Request) => Promise<Response>) | undefined;

const make = (env: Env) => {
  if (!env.AUTH_URL || !env.ALLOWED_ORIGINS) {
    throw new Error('Connect Cloud needs AUTH_URL and ALLOWED_ORIGINS');
  }
  return serve({
    auth: { url: env.AUTH_URL },
    origins: env.ALLOWED_ORIGINS.split(','),
    database: env.DB,
    catalog: env.CATALOG
      ? Schema.decodeUnknownSync(CatalogJson)(env.CATALOG)
      : {},
    ...(env.MIN_CONNECT ? { minConnect: env.MIN_CONNECT } : {}),
    ...(env.PLUGIN_PACKAGES === undefined
      ? {}
      : { packages: fromR2(env.PLUGIN_PACKAGES) }),
  });
};

const isCloudApi = (pathname: string) =>
  pathname === '/rpc' ||
  pathname.startsWith('/rpc/') ||
  pathname === AUTH_PATH ||
  pathname.startsWith(REGISTRY_RPC_PATH) ||
  pathname.startsWith(`${PACKAGES_PATH}/`);

const VERSION_PATH = '/rpc/version';

const isPageHost = (url: URL, env: Env) =>
  pageOfHost(url.hostname) !== null &&
  allowsOrigin(env.ALLOWED_ORIGINS.split(','))(url.origin);

const isPageAsked = (request: Request, url: URL) => {
  const asked = request.headers.get(PAGE_HEADER);
  const page = asked === null ? null : pageOfHost(asked);
  const place = placeOfConnect(url.hostname);
  return (
    (url.pathname === PAGE_PREFIX ||
      url.pathname.startsWith(`${PAGE_PREFIX}/`)) &&
    page !== null &&
    place !== null &&
    samePlace(place, page)
  );
};

export default {
  fetch: (request: Request, env: Env) => {
    const url = new URL(request.url);
    if (isPageHost(url, env) || isPageAsked(request, url))
      return servePage(request, env);
    const { pathname } = url;
    if (pathname === VERSION_PATH)
      return Response.json({
        commit: env.COMMIT ?? null,
        deployedAt: env.DEPLOYED_AT ?? null,
      });
    return isCloudApi(pathname)
      ? (served ??= make(env))(request)
      : start.fetch(request, env);
  },
};
