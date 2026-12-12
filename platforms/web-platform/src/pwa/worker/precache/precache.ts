import { Effect, Option } from 'effect';
import {
  type BuildId,
  isPrecacheCacheName,
  precacheCacheName,
} from '../../contract/build/index.js';
import type { WorkerBuildInfo } from '../../contract/config/index.js';
import {
  attempt,
  deleteCaches,
  fetchNetwork,
  GlobalScope,
  openCache,
} from '../global-scope/index.js';
import { downloadEntry } from './download.js';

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
