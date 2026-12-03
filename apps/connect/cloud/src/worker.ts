import { Schema } from 'effect';
import start from 'virtual:kabuki-start/worker';
import { AUTH_PATH, Release } from '@kestack/connect/heartbeat';
import { PACKAGES_PATH, REGISTRY_RPC_PATH } from '@kestack/connect-registry';
import { fromR2 } from '@kestack/connect-registry/bucket';
import { serve } from './server/index.js';

interface Env {
  readonly AUTH_URL: string;
  readonly ALLOWED_ORIGINS: string;
  readonly CATALOG?: string;
  readonly MIN_CONNECT?: string;
  readonly DB: D1Database;
  readonly PLUGIN_PACKAGES?: R2Bucket;
  readonly COMMIT?: string;
}

const CatalogJson = Schema.fromJsonString(
  Schema.Record(
    Schema.String,
    Schema.Struct({
      ...Release.fields,
      enabledByDefault: Schema.Boolean,
      about: Schema.String,
      mcp: Schema.Boolean,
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

export default {
  fetch: (request: Request, env: Env) => {
    const { pathname } = new URL(request.url);
    if (pathname === VERSION_PATH)
      return Response.json({ commit: env.COMMIT ?? null });
    return isCloudApi(pathname)
      ? (served ??= make(env))(request)
      : start.fetch(request, env);
  },
};
