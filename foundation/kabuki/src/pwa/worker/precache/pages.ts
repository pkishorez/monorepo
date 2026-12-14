import { Effect, Option } from 'effect';
import {
  decodePagesManifest,
  PAGES_CACHE,
  type PageEntry,
  type PagesManifest,
  pageFiles,
  pagesManifestUrl,
} from '../../build/index.ts';
import { attempt, fetchNetwork, GlobalScope, openCache } from './scope.ts';

const PATH_HEADER = 'x-kabuki-page';
const DATA_HEADER = 'x-kabuki-page-data';
const HASH_HEADER = 'x-kabuki-page-hash';

interface Kept {
  readonly key: Request;
  readonly path: string;
  readonly data: ReadonlyArray<string>;
  readonly hash: string | null;
}

const withoutTrailingSlash = (path: string): string =>
  path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;

const isKeepable = (response: Response): boolean =>
  response.status === 200 &&
  response.type !== 'opaque' &&
  !response.redirected &&
  !/no-store|private/i.test(response.headers.get('cache-control') ?? '');

const manifestUrl = Effect.map(
  GlobalScope,
  (scope) =>
    new URL(pagesManifestUrl(new URL(scope.scope).pathname), scope.origin).href,
);

const decodeText = (text: string): Option.Option<PagesManifest> =>
  Option.liftThrowable(JSON.parse)(text).pipe(
    Option.flatMap(decodePagesManifest),
  );

const fromNetwork = (url: string, cache: Cache) =>
  Effect.gen(function* () {
    const response = yield* fetchNetwork(url, { cache: 'no-cache' });
    if (!isKeepable(response)) return Option.none<PagesManifest>();
    const text = yield* attempt(() => response.text());
    const manifest = decodeText(text);
    if (Option.isSome(manifest)) {
      yield* attempt(() =>
        cache.put(
          url,
          new Response(text, {
            headers: { 'content-type': 'application/json' },
          }),
        ),
      );
    }
    return manifest;
  });

const fromCache = (url: string, cache: Cache) =>
  Effect.gen(function* () {
    const hit = yield* attempt(() => cache.match(url));
    if (hit === undefined) return Option.none<PagesManifest>();
    return decodeText(yield* attempt(() => hit.text()));
  });

export const readPagesManifest: Effect.Effect<
  Option.Option<PagesManifest>,
  never,
  GlobalScope
> = Effect.gen(function* () {
  const url = yield* manifestUrl;
  const cache = yield* openCache(PAGES_CACHE);
  const fresh = yield* fromNetwork(url, cache).pipe(
    Effect.orElseSucceed(() => Option.none<PagesManifest>()),
  );
  return Option.isSome(fresh) ? fresh : yield* fromCache(url, cache);
}).pipe(Effect.orElseSucceed(() => Option.none<PagesManifest>()));

const download = (url: string) =>
  Effect.flatMap(fetchNetwork(url, { cache: 'no-cache' }), (response) =>
    isKeepable(response)
      ? attempt(() => response.arrayBuffer()).pipe(
          Effect.map((body) => ({ body, headers: response.headers })),
        )
      : Effect.fail(new Error(`${url} answered ${response.status}`)),
  );

const keepPage = (cache: Cache, page: PageEntry) =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const urls = pageFiles(page).map(
      (file) => new URL(file, scope.origin).href,
    );
    const files = yield* Effect.forEach(urls, download, { concurrency: 4 });
    yield* Effect.forEach(
      files,
      (file, index) => {
        const headers = new Headers(file.headers);
        if (index === 0) {
          headers.set(PATH_HEADER, page.path);
          headers.set(DATA_HEADER, JSON.stringify(page.data));
          headers.set(HASH_HEADER, page.hash);
        }
        return attempt(() =>
          cache.put(urls[index]!, new Response(file.body, { headers })),
        );
      },
      { discard: true },
    );
  });

export const cachePages = (
  paths: ReadonlyArray<string>,
): Effect.Effect<
  { readonly cached: string[]; readonly failed: string[] },
  never,
  GlobalScope
> =>
  Effect.gen(function* () {
    const manifest = yield* readPagesManifest;
    const byPath = new Map(
      Option.match(manifest, {
        onNone: () => [],
        onSome: ({ pages }) => pages.map((page) => [page.path, page] as const),
      }),
    );
    const cache = yield* openCache(PAGES_CACHE).pipe(Effect.option);
    const results = yield* Effect.forEach(
      paths,
      (path) => {
        const page = byPath.get(withoutTrailingSlash(path));
        if (page === undefined || Option.isNone(cache)) {
          return Effect.succeed([path, false] as const);
        }
        return keepPage(cache.value, page).pipe(
          Effect.as([path, true] as const),
          Effect.orElseSucceed(() => [path, false] as const),
        );
      },
      { concurrency: 4 },
    );
    return {
      cached: results.filter(([, ok]) => ok).map(([path]) => path),
      failed: results.filter(([, ok]) => !ok).map(([path]) => path),
    };
  });

const keptIn = (cache: Cache) =>
  Effect.gen(function* () {
    const keys = yield* attempt(() => cache.keys());
    const entries = yield* Effect.forEach(keys, (key) =>
      Effect.map(
        attempt(() => cache.match(key)),
        (hit): ReadonlyArray<Kept> => {
          const path = hit?.headers.get(PATH_HEADER);
          if (path === null || path === undefined) return [];
          const data = Option.liftThrowable(JSON.parse)(
            hit?.headers.get(DATA_HEADER) ?? '[]',
          ).pipe(
            Option.filter((files: unknown) => Array.isArray(files)),
            Option.map((files) => (files as Array<unknown>).map(String)),
            Option.getOrElse((): ReadonlyArray<string> => []),
          );
          return [
            { key, path, data, hash: hit?.headers.get(HASH_HEADER) ?? null },
          ];
        },
      ),
    );
    return entries.flat();
  });

export const keptPages: Effect.Effect<
  ReadonlyArray<string>,
  never,
  GlobalScope
> = Effect.flatMap(openCache(PAGES_CACHE), keptIn).pipe(
  Effect.map((kept) => kept.map((page) => page.path)),
  Effect.orElseSucceed((): ReadonlyArray<string> => []),
);

export const dropPages = (
  paths: ReadonlyArray<string> | 'all',
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    if (paths === 'all') {
      yield* attempt(() => scope.caches.delete(PAGES_CACHE));
      return;
    }
    const dropped = new Set(paths.map(withoutTrailingSlash));
    const cache = yield* openCache(PAGES_CACHE);
    const kept = yield* keptIn(cache);
    const [gone, staying] = [
      kept.filter((page) => dropped.has(page.path)),
      kept.filter((page) => !dropped.has(page.path)),
    ];
    const needed = new Set(staying.flatMap((page) => page.data));
    const data = gone
      .flatMap((page) => page.data)
      .filter((file) => !needed.has(file))
      .map((file) => new URL(file, scope.origin).href);
    yield* Effect.forEach(
      [...gone.map((page) => page.key), ...data],
      (key) => attempt(() => cache.delete(key)),
      { discard: true },
    );
  });

export const matchKept = (
  request: Request,
): Effect.Effect<Option.Option<Response>, never, GlobalScope> =>
  Effect.flatMap(openCache(PAGES_CACHE), (cache) =>
    attempt(() => cache.match(request.url)),
  ).pipe(
    Effect.map(Option.fromNullishOr),
    Effect.orElseSucceed(() => Option.none<Response>()),
  );

const pagesCache = Effect.gen(function* () {
  const scope = yield* GlobalScope;
  const exists = yield* attempt(() => scope.caches.has(PAGES_CACHE));
  return exists
    ? Option.some(yield* openCache(PAGES_CACHE))
    : Option.none<Cache>();
});

/** Saves a fresh copy of a file a kept page holds, so the kept copy follows the network. */
export const refreshKept = (
  request: Request,
  response: Response,
): Effect.Effect<void, never, GlobalScope> =>
  Effect.gen(function* () {
    if (!isKeepable(response)) return;
    const cache = yield* pagesCache;
    if (Option.isNone(cache)) return;
    const held = yield* attempt(() => cache.value.match(request.url));
    if (held === undefined || held.headers.has(PATH_HEADER)) return;
    yield* attempt(() => cache.value.put(request.url, response));
  }).pipe(Effect.ignore);

const sweep = (cache: Cache, manifest: string) =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const kept = yield* keptIn(cache);
    const needed = new Set([
      manifest,
      ...kept.map((page) => page.key.url),
      ...kept.flatMap((page) =>
        page.data.map((file) => new URL(file, scope.origin).href),
      ),
    ]);
    const keys = yield* attempt(() => cache.keys());
    yield* Effect.forEach(
      keys.filter((key) => !needed.has(key.url)),
      (key) => attempt(() => cache.delete(key)),
      { discard: true },
    );
  });

/**
 * Checks the kept pages against the Pages manifest of the build that just
 * activated: a page it no longer lists is dropped, a page whose hash
 * changed is kept again, and a file no kept page needs is deleted.
 *
 * Offline, or with no manifest, it changes nothing.
 */
export const recheckKept: Effect.Effect<void, never, GlobalScope> = Effect.gen(
  function* () {
    const cache = yield* pagesCache;
    if (Option.isNone(cache)) return;
    const url = yield* manifestUrl;
    const manifest = yield* fromNetwork(url, cache.value);
    if (Option.isNone(manifest)) return;
    const byPath = new Map(
      manifest.value.pages.map((page) => [page.path, page] as const),
    );
    const kept = yield* keptIn(cache.value);
    yield* Effect.forEach(
      kept,
      (page) => {
        const listed = byPath.get(page.path);
        if (listed === undefined) {
          return attempt(() => cache.value.delete(page.key));
        }
        return listed.hash !== '' && listed.hash === page.hash
          ? Effect.void
          : keepPage(cache.value, listed).pipe(Effect.ignore);
      },
      { discard: true, concurrency: 4 },
    );
    yield* sweep(cache.value, url);
  },
).pipe(Effect.ignore);
