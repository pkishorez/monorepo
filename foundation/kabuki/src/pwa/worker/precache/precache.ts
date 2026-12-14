import { Effect, Option, Schema } from 'effect';
import {
  type BuildId,
  isPrecacheCacheName,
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

const downloadEntry = (
  cache: Cache,
  url: string,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    if ((yield* attempt(() => cache.match(url))) !== undefined) return;
    const response = yield* fetchNetwork(url, { cache: 'reload' });
    if (!response.ok) {
      return yield* Effect.fail(
        new Error(`Precache download failed: ${url} (${response.status})`),
      );
    }
    yield* attempt(() => cache.put(url, withoutRedirect(response)));
  });

const withoutRedirect = (response: Response): Response =>
  response.redirected
    ? new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    : response;

const downloadPage = (
  cache: Cache,
  url: string,
  build: string | undefined,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const held = yield* attempt(() => cache.match(url));
    if (held !== undefined && (yield* isDrawnBy(held, build))) return;
    const first = yield* drawnBy(url, { cache: 'reload' }, build);
    const page = Option.isSome(first)
      ? first
      : yield* drawnBy(
          url,
          { cache: 'no-store', headers: { 'cache-control': 'no-cache' } },
          build,
        );
    if (Option.isNone(page)) {
      yield* attempt(() => cache.delete(url));
      return yield* Effect.fail(
        new Error(`Precache download failed: ${url} is another build's page`),
      );
    }
    yield* attempt(() => cache.put(url, page.value));
  });

const drawnBy = (
  url: string,
  init: RequestInit,
  build: string | undefined,
): Effect.Effect<Option.Option<Response>, Error, GlobalScope> =>
  Effect.gen(function* () {
    const response = yield* fetchNetwork(url, init);
    if (!response.ok) {
      return yield* Effect.fail(
        new Error(`Precache download failed: ${url} (${response.status})`),
      );
    }
    const body = yield* attempt(() => response.text());
    if (build !== undefined && !body.includes(build)) return Option.none();
    return Option.some(
      new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      }),
    );
  });

const isDrawnBy = (
  page: Response,
  build: string | undefined,
): Effect.Effect<boolean, Error> =>
  build === undefined
    ? Effect.succeed(true)
    : Effect.map(
        attempt(() => page.text()),
        (body) => body.includes(build),
      );

export const installPrecache = (
  info: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const cache = yield* openCache(precacheCacheName(info.buildId));
    yield* Effect.forEach(
      info.precache,
      (entry) => downloadEntry(cache, new URL(entry.url, scope.origin).href),
      { discard: true, concurrency: 8 },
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

const PAGES_URL = '/_kabuki/pages';
export const SHELL_URL = '/_kabuki/shell';

const Pages = Schema.Struct({
  build: Schema.optional(Schema.String),
  shell: Schema.Literal(SHELL_URL),
});

const decode = Schema.decodeUnknownOption(Pages);

export const installShell = (
  buildId: BuildId,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const response = yield* fetchNetwork(PAGES_URL, { cache: 'reload' });
    if (response.status >= 500) {
      return yield* Effect.fail(
        new Error(`Install failed: ${PAGES_URL} (${response.status})`),
      );
    }
    if (!response.ok) return;
    const body = yield* attempt(() => response.text());
    const pages = Option.liftThrowable(JSON.parse)(body).pipe(
      Option.flatMap(decode),
    );
    if (Option.isNone(pages)) return;
    const cache = yield* openCache(precacheCacheName(buildId));
    yield* downloadPage(
      cache,
      new URL(SHELL_URL, scope.origin).href,
      pages.value.build,
    );
  });
