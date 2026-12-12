import { Effect } from 'effect';
import {
  isFormerCacheName,
  isRuntimeCacheName,
  runtimeCacheName,
} from '../../contract/build/index.js';
import type {
  WorkerBuildInfo,
  WorkerConfig,
} from '../../contract/config/index.js';
import { attempt, deleteCaches, GlobalScope } from '../global-scope/index.js';
import {
  deleteOtherPrecaches,
  installPrecache,
  installShell,
} from '../precache/index.js';

export const onInstall = (
  info: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const firstInstall = !scope.hasActiveWorker();
    yield* installPrecache(info);
    yield* installShell(info.buildId);
    if (firstInstall) yield* attempt(() => scope.skipWaiting());
  });

export const onActivate = (
  info: WorkerBuildInfo,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const kept = keptRuntimeCaches(info.config);
    if (!scope.hasNewerWorker()) yield* deleteOtherPrecaches(info.buildId);
    yield* deleteCaches((name) => isRuntimeCacheName(name) && !kept.has(name));
    yield* deleteCaches(isFormerCacheName);
    yield* attempt(() => scope.claimClients());
  });

const keptRuntimeCaches = (config: WorkerConfig): ReadonlySet<string> =>
  new Set(config.strategies.map((rule) => runtimeCacheName(rule.cacheName)));
