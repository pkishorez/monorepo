import { Effect, Option } from 'effect';
import {
  findStrategyRule,
  runtimeCacheName,
  type StrategyName,
  type WorkerConfig,
} from '../../../build/index.ts';
import {
  fetchNetwork,
  type GlobalScope,
  KeepAlive,
} from '../../precache/index.ts';
import { type CacheStore, cacheStore } from './cache-store.ts';
import { networkFirst } from './network-first.ts';

/** Told each response a strategy fetched, after it saved its own copy. */
export type OnFresh = (
  request: Request,
  response: Response,
) => Effect.Effect<void, never, GlobalScope>;

type Strategy = (
  request: Request,
  store: CacheStore,
  networkTimeoutMs: number | undefined,
) => Effect.Effect<Response, Error, GlobalScope | KeepAlive>;

const withFresh = (store: CacheStore, onFresh: OnFresh): CacheStore => ({
  match: store.match,
  put: (request, response) =>
    Effect.andThen(
      store.put(request, response.clone()),
      onFresh(request, response),
    ),
});

const fetchAndSave = (request: Request, store: CacheStore) =>
  Effect.tap(fetchNetwork(request), (response) =>
    store.put(request, response.clone()),
  );

const missing = (request: Request) =>
  new Error(`Not in the Runtime Cache: ${request.url}`);

const strategies: Record<StrategyName, Strategy> = {
  'network-first': (request, store, networkTimeoutMs) =>
    networkFirst({
      network: fetchAndSave(request, store),
      fallback: store.match(request),
      timeoutMs: networkTimeoutMs,
    }),

  'cache-first': (request, store) =>
    Effect.flatMap(
      store.match(request),
      Option.match({
        onNone: () => fetchAndSave(request, store),
        onSome: Effect.succeed,
      }),
    ),

  'stale-while-revalidate': (request, store) =>
    Effect.gen(function* () {
      const cached = yield* store.match(request);
      if (Option.isNone(cached)) return yield* fetchAndSave(request, store);
      const revalidate = yield* Effect.forkDetach(fetchAndSave(request, store));
      (yield* KeepAlive)(revalidate);
      return cached.value;
    }),

  'network-only': (request) => fetchNetwork(request),

  'cache-only': (request, store) =>
    Effect.flatMap(
      store.match(request),
      Option.match({
        onNone: () => Effect.fail(missing(request)),
        onSome: Effect.succeed,
      }),
    ),
};

export const handleRuntimeCache = (
  config: WorkerConfig,
  request: Request,
  origin: string,
  onFresh: OnFresh = () => Effect.void,
): Option.Option<Effect.Effect<Response, Error, GlobalScope | KeepAlive>> =>
  Option.map(findStrategyRule(config.strategies, request, origin), (rule) =>
    strategies[rule.strategy](
      request,
      withFresh(
        cacheStore({
          name: runtimeCacheName(rule.cacheName),
          maxEntries: rule.maxEntries,
          maxAgeSeconds: rule.maxAgeSeconds,
        }),
        onFresh,
      ),
      rule.networkTimeoutMs,
    ),
  );
