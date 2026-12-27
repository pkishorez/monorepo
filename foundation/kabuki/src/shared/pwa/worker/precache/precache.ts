import { Effect, Option } from 'effect';
import {
  type BuildId,
  isPrecacheCacheName,
  makeProgress,
  type PrecacheEntry,
  precacheCacheName,
  type WorkerBuildInfo,
} from '../../build/index.ts';
import {
  attempt,
  deleteCaches,
  fetchNetwork,
  GlobalScope,
  openCache,
} from './scope.ts';

const failed = (url: string, why: string) =>
  new Error(`Precache download failed: ${url} ${why}`);

const download = (
  url: string,
  init: RequestInit,
): Effect.Effect<Response, Error, GlobalScope> =>
  Effect.flatMap(fetchNetwork(url, init), (response) =>
    response.ok
      ? Effect.succeed(response)
      : Effect.fail(failed(url, `(${response.status})`)),
  );

const isPageInstead = (response: Response, entry: PrecacheEntry): boolean =>
  !entry.url.endsWith('.html') &&
  (response.headers.get('content-type') ?? '').startsWith('text/html');

const downloadFile = (
  url: string,
  entry: PrecacheEntry,
): Effect.Effect<Response, Error, GlobalScope> =>
  Effect.flatMap(download(url, { cache: 'reload' }), (response) =>
    isPageInstead(response, entry)
      ? Effect.fail(failed(url, 'answered with a page'))
      : Effect.succeed(response),
  );

const REVISION_HEADER = 'x-kabuki-revision';

const withRevision = (response: Response, entry: PrecacheEntry): Response => {
  const headers = new Headers(response.headers);
  headers.set(REVISION_HEADER, entry.revision);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

const hex = (bytes: ArrayBuffer): string =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

const revisionOf = (body: ArrayBuffer): Effect.Effect<string, Error> =>
  Effect.map(
    attempt(() => crypto.subtle.digest('SHA-256', body)),
    (digest) => hex(digest).slice(0, 16),
  );

const shellOfThisBuild = (
  url: string,
  init: RequestInit,
  entry: PrecacheEntry,
  buildId: BuildId,
): Effect.Effect<Option.Option<Response>, Error, GlobalScope> =>
  Effect.gen(function* () {
    const response = yield* download(url, init);
    const body = yield* attempt(() => response.arrayBuffer());
    const ours =
      (yield* revisionOf(body)) === entry.revision ||
      new TextDecoder().decode(body).includes(buildId);
    if (!ours) return Option.none();
    return Option.some(
      new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      }),
    );
  });

const downloadShell = (
  url: string,
  entry: PrecacheEntry,
  buildId: BuildId,
): Effect.Effect<Response, Error, GlobalScope> =>
  Effect.gen(function* () {
    const first = yield* shellOfThisBuild(
      url,
      { cache: 'reload' },
      entry,
      buildId,
    );
    if (Option.isSome(first)) return first.value;
    const again = yield* shellOfThisBuild(
      url,
      { cache: 'no-store', headers: { 'cache-control': 'no-cache' } },
      entry,
      buildId,
    );
    if (Option.isSome(again)) return again.value;
    return yield* Effect.fail(failed(url, "is another build's App Shell"));
  });

const downloadEntry = (
  cache: Cache,
  url: string,
  entry: PrecacheEntry,
  info: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const held = yield* attempt(() => cache.match(url));
    if (
      held?.headers.get(REVISION_HEADER) === entry.revision &&
      !isPageInstead(held, entry)
    )
      return;
    const response =
      entry.url === shellOf(info)
        ? yield* downloadShell(url, entry, info.buildId)
        : yield* downloadFile(url, entry);
    yield* attempt(() => cache.put(url, withRevision(response, entry)));
  });

const DOWNLOADED_AT = '/__kabuki/downloaded-at';

const downloadedAtKey = (origin: string) => new URL(DOWNLOADED_AT, origin).href;

export const downloadedAt = (
  buildId: BuildId,
): Effect.Effect<string | null, never, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const cache = yield* openCache(precacheCacheName(buildId));
    const held = yield* attempt(() =>
      cache.match(downloadedAtKey(scope.origin)),
    );
    return held === undefined ? null : yield* attempt(() => held.text());
  }).pipe(Effect.orElseSucceed(() => null));

export const installPrecache = (
  info: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const cache = yield* openCache(precacheCacheName(info.buildId));
    const total = info.precache.length;
    let done = 0;
    const tell = () =>
      attempt(() =>
        scope.tellPages(makeProgress(info.buildId, done, total)),
      ).pipe(Effect.ignore);
    yield* tell();
    yield* Effect.forEach(
      info.precache,
      (entry) =>
        downloadEntry(
          cache,
          new URL(entry.url, scope.origin).href,
          entry,
          info,
        ).pipe(
          Effect.andThen(Effect.sync(() => void done++)),
          Effect.andThen(tell),
        ),
      { discard: true, concurrency: 8 },
    );
    const key = downloadedAtKey(scope.origin);
    if ((yield* attempt(() => cache.match(key))) === undefined)
      yield* attempt(() =>
        cache.put(key, new Response(new Date().toISOString())),
      );
  });

export const precachedUrls = (
  info: WorkerBuildInfo,
  origin: string,
): ReadonlySet<string> =>
  new Set(info.precache.map((entry) => new URL(entry.url, origin).href));

export const matchPrecache = (
  buildId: BuildId,
  url: string,
): Effect.Effect<Option.Option<Response>, never, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const cache = yield* openCache(precacheCacheName(buildId));
    const hit = yield* attempt(() =>
      cache.match(new URL(url, scope.origin).href),
    );
    return Option.fromNullishOr(hit);
  }).pipe(Effect.orElseSucceed(() => Option.none<Response>()));

export const servePrecached = (
  buildId: BuildId,
  request: Request,
): Effect.Effect<Response, Error, GlobalScope> =>
  Effect.flatMap(
    matchPrecache(buildId, request.url),
    Option.match({
      onNone: () => fetchNetwork(request),
      onSome: Effect.succeed,
    }),
  );

export const deleteOtherPrecaches = (
  buildId: BuildId,
): Effect.Effect<void, Error, GlobalScope> =>
  deleteCaches(
    (name) => isPrecacheCacheName(name) && name !== precacheCacheName(buildId),
  );

const SHELL_FILE = '/_shell.html';

export const shellOf = (info: WorkerBuildInfo): string | null =>
  info.precache.find((entry) => entry.url.endsWith(SHELL_FILE))?.url ?? null;
