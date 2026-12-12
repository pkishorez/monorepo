import type { Effect } from 'effect';
import { Option } from 'effect';
import {
  isRuntimeCacheName,
  runtimeCacheName,
} from '../../../contract/build/index.js';
import type { WorkerConfig } from '../../../contract/config/index.js';
import { findStrategyRule } from '../../../contract/config/strategy/index.js';
import {
  deleteCaches,
  type GlobalScope,
  type KeepAlive,
} from '../../global-scope/index.js';
import { cacheStore } from './cache-store.js';
import { strategies } from './kinds.js';

export const handleRuntimeCache = (
  config: WorkerConfig,
  request: Request,
  origin: string,
): Option.Option<Effect.Effect<Response, Error, GlobalScope | KeepAlive>> =>
  Option.map(findStrategyRule(config.strategies, request, origin), (rule) =>
    strategies[rule.strategy](
      request,
      cacheStore({
        name: runtimeCacheName(rule.cacheName),
        maxEntries: rule.maxEntries,
        maxAgeSeconds: rule.maxAgeSeconds,
      }),
      rule.networkTimeoutMs,
    ),
  );

export const clearRuntimeCaches: Effect.Effect<void, Error, GlobalScope> =
  deleteCaches(isRuntimeCacheName);
