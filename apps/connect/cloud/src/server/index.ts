import { Effect, Layer, Schema } from 'effect';
import { auth, type AuthOptions } from '@kestack/auth-toolkit/server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  type D1SQLiteConfig,
  type D1Statement,
  makeD1SQLite,
} from '@kestack/std-toolkit/db/sqlite/d1';
import {
  AUTH_PATH,
  AuthInfo,
  HEARTBEAT_PATH,
  HeartbeatApi,
  outdatedLine,
  UPGRADE_REQUIRED,
  VERSION_HEADER,
} from '@kestack/connect-protocol/heartbeat';
import {
  UPLOAD_LIMIT,
  UPLOAD_PATH,
  UploadApi,
} from '@kestack/connect-protocol/package';
import { allowsOrigin } from '@kestack/connect-plugin/link';
import { pageOfHost } from '@kestack/connect-protocol/forward';
import {
  fileOfPath,
  fileResponse,
  PACKAGES_PATH,
} from '@kestack/connect-plugin/packages';
import {
  type Bucket,
  BucketFailed,
  cloudPackages,
  cloudTable,
  fromR2,
  memoryBucket,
  ownPrefix,
} from './db/index.js';
import { AppApi, APP_PATH } from './rpc/app/contract/index.js';
import { appHandlers } from './rpc/app/real/index.js';
import { heartbeatHandlers } from './rpc/heartbeat/real/index.js';
import { REACH_PATH, ReachApi } from './rpc/reach/contract/index.js';
import { pageOfOrigin, reachHandlers } from './rpc/reach/real/index.js';
import { uploadHandlers } from './rpc/upload/real/index.js';
import type {
  CollectionEntries,
  CollectionEntry,
} from './services/collection/contract/index.js';
import {
  collectionOver,
  officialEntryOf,
  OWN_PATH,
} from './services/collection/real/index.js';
import { connectionsOver } from './services/connections/real/index.js';

export { cloudTable };

export {
  appHandlers,
  BucketFailed,
  cloudPackages,
  collectionOver,
  connectionsOver,
  fromR2,
  heartbeatHandlers,
  memoryBucket,
  officialEntryOf,
  OWN_PATH,
  reachHandlers,
  uploadHandlers,
};

const UPLOAD_BODY_LIMIT = 16 * 1024 * 1024;

const notFound = () => new Response('Not found', { status: 404 });

const isPageOrigin = (origin: string) => {
  try {
    return pageOfHost(new URL(origin).hostname) !== null;
  } catch {
    return false;
  }
};

const forbidden = (headers: Record<string, string> = {}) =>
  new Response('Forbidden', { status: 403, headers });

const corsFor = (request: Request, origin: string): Record<string, string> => ({
  'access-control-allow-origin': origin,
  'access-control-allow-credentials': 'true',
  'access-control-allow-methods': 'POST',
  'access-control-allow-headers':
    request.headers.get('access-control-request-headers') ?? '',
  'access-control-max-age': '600',
  vary: 'Origin',
});

const PUBLIC_CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET',
  'access-control-max-age': '600',
};

const withHeaders = (response: Response, more: Record<string, string>) => {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(more)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
};

const OWN_FILE = new RegExp(`^${OWN_PATH}/([a-f0-9]{10})(/.*)$`);

const placeOfFile = (pathname: string) => {
  if (pathname.startsWith(`${PACKAGES_PATH}/`))
    return { prefix: null, path: pathname };
  const own = OWN_FILE.exec(pathname);
  return own === null || !own[2]!.startsWith(`${PACKAGES_PATH}/`)
    ? null
    : { prefix: ownPrefix(own[1]!), path: own[2]! };
};

const packagesOver = (bucket: Bucket | undefined) => {
  if (bucket === undefined) return () => Promise.resolve(notFound());
  return async (request: Request): Promise<Response> => {
    const place = placeOfFile(new URL(request.url).pathname)!;
    const packages =
      place.prefix === null
        ? cloudPackages(bucket)
        : cloudPackages(bucket, place.prefix);
    const cors = {
      ...PUBLIC_CORS,
      'access-control-allow-headers':
        request.headers.get('access-control-request-headers') ?? '',
    };
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: cors });
    const at = fileOfPath(place.path);
    if (at === null || request.method !== 'GET')
      return withHeaders(fileResponse(null), cors);
    const file = await Effect.runPromise(
      packages.file(at.hash, at.file).pipe(
        Effect.map(fileResponse),
        Effect.catchTag('BucketFailed', () =>
          Effect.succeed(
            new Response('The Packages could not be read', { status: 503 }),
          ),
        ),
      ),
    );
    return withHeaders(file, cors);
  };
};

export const serveOver = (options: {
  readonly guard: ReturnType<typeof auth.rpc>;
  readonly authInfo: AuthInfo;
  readonly origins: ReadonlyArray<string>;
  readonly driver: SQLiteDriver;
  readonly official?: Official;
  readonly minCli?: string;
  readonly packages?: Bucket;
}) => {
  const minCli = options.minCli ?? null;
  const table = SQLite.bind(cloudTable, {
    database: options.driver,
    mode: 'persistent',
  }).layer;
  const servicesFor = (request: Request) =>
    Layer.mergeAll(
      collectionOver(table, {
        official: options.official ?? {},
        origin: new URL(request.url).origin,
        ...(options.packages === undefined
          ? {}
          : { packages: options.packages }),
      }),
      connectionsOver(table),
    );
  const heartbeat = (request: Request) =>
    server(
      HeartbeatApi,
      Layer.mergeAll(
        heartbeatHandlers.pipe(Layer.provide(servicesFor(request))),
        options.guard,
      ),
    )(request);
  const app = (request: Request) =>
    server(
      AppApi,
      Layer.mergeAll(
        appHandlers(minCli).pipe(Layer.provide(servicesFor(request))),
        options.guard,
      ),
    )(request);
  const upload = (request: Request) =>
    server(
      UploadApi,
      Layer.mergeAll(
        uploadHandlers.pipe(Layer.provide(servicesFor(request))),
        options.guard,
      ),
    )(request);
  const reach = (request: Request) =>
    server(
      ReachApi,
      Layer.mergeAll(
        reachHandlers({
          connect: new URL(request.url).origin,
          origin: request.headers.get('origin'),
        }).pipe(Layer.provide(servicesFor(request))),
        options.guard,
      ),
    )(request);
  const allowed = allowsOrigin(options.origins);
  const authBody = JSON.stringify(
    Schema.encodeSync(AuthInfo.schema)(options.authInfo),
  );

  const packageFiles = packagesOver(options.packages);

  const heartbeatCall = (request: Request) => {
    if (request.headers.get('origin') !== null) return forbidden();
    const outdated = outdatedLine(request.headers.get(VERSION_HEADER), minCli);
    return outdated === null
      ? heartbeat(request)
      : new Response(outdated, {
          status: UPGRADE_REQUIRED,
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
  };

  const uploadCall = (request: Request) => {
    if (request.headers.get('origin') !== null) return forbidden();
    const outdated = outdatedLine(request.headers.get(VERSION_HEADER), minCli);
    if (outdated !== null)
      return new Response(outdated, {
        status: UPGRADE_REQUIRED,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    const length = Number(request.headers.get('content-length') ?? '0');
    if (length > UPLOAD_BODY_LIMIT)
      return new Response(
        `A Version may be at most ${UPLOAD_LIMIT / 1024 / 1024} MB`,
        {
          status: 413,
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        },
      );
    return upload(request);
  };

  const appCall = async (request: Request) => {
    const origin = request.headers.get('origin');
    if (origin !== null && (!allowed(origin) || isPageOrigin(origin)))
      return forbidden({ vary: 'Origin' });
    const cors: Record<string, string> =
      origin === null ? { vary: 'Origin' } : corsFor(request, origin);
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: cors });
    return withHeaders(await app(request), cors);
  };

  const reachCall = async (request: Request) => {
    const origin = request.headers.get('origin');
    if (origin !== null && pageOfOrigin(request.url, origin) === null)
      return forbidden({ vary: 'Origin' });
    const cors: Record<string, string> =
      origin === null ? { vary: 'Origin' } : corsFor(request, origin);
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: cors });
    return withHeaders(await reach(request), cors);
  };

  return async (request: Request): Promise<Response> => {
    if (placeOfFile(new URL(request.url).pathname) !== null)
      return packageFiles(request);
    const pathname = new URL(request.url).pathname.replace(/\/+$/, '');
    if (pathname === AUTH_PATH && request.method === 'GET')
      return new Response(authBody, {
        headers: {
          'content-type': 'application/json',
          'access-control-allow-origin': '*',
        },
      });
    if (pathname === HEARTBEAT_PATH) return heartbeatCall(request);
    if (pathname === APP_PATH) return appCall(request);
    if (pathname === UPLOAD_PATH) return uploadCall(request);
    if (pathname === REACH_PATH) return reachCall(request);
    return notFound();
  };
};

export const serve = <Statement extends D1Statement<Statement>>(options: {
  readonly auth: AuthOptions;
  readonly origins: ReadonlyArray<string>;
  readonly database: D1SQLiteConfig<Statement>['database'];
  readonly official?: Official;
  readonly minCli?: string;
  readonly packages?: Bucket;
}) => {
  const { auth: authOptions, database, ...rest } = options;
  return serveOver({
    ...rest,
    guard: auth.rpc(authOptions),
    authInfo: { url: authOptions.url },
    driver: makeD1SQLite({ database }),
  });
};

export type { Bucket };
export type Official = CollectionEntries;
export type { CollectionEntry };
