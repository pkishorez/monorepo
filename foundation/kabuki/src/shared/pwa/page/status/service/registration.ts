import { Context, Effect, Layer, Option } from 'effect';
import {
  type ClientBuildInfo,
  isPwaCacheName,
  isRuntimeCacheName,
} from '../../../build/index.ts';
import { isBrowser } from './dom.ts';
import { makeStatus, type StatusService, unsupported } from './status.ts';

const hasServiceWorkerApi = (): boolean =>
  isBrowser() && 'serviceWorker' in navigator;

const scriptPath = (registration: ServiceWorkerRegistration) => {
  const worker =
    registration.active ?? registration.waiting ?? registration.installing;
  return worker === null ? null : new URL(worker.scriptURL).pathname;
};

const unregister = (config: ClientBuildInfo): Effect.Effect<void> =>
  Effect.tryPromise(async () => {
    const stale = (await navigator.serviceWorker.getRegistrations()).filter(
      (registration) => scriptPath(registration) === config.swUrl,
    );
    if (stale.length === 0) return;
    await Promise.all(stale.map((registration) => registration.unregister()));
    if (typeof caches === 'undefined') return;
    const names = await caches.keys();
    await Promise.all(
      names.filter(isPwaCacheName).map((name) => caches.delete(name)),
    );
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning(
        'kabuki/pwa: removing the old service worker failed',
        error,
      ),
    ),
  );

const registered = (
  config: ClientBuildInfo,
): Effect.Effect<Option.Option<ServiceWorkerRegistration>> =>
  Effect.tryPromise(() =>
    navigator.serviceWorker.getRegistration(config.scope),
  ).pipe(
    Effect.map((registration) =>
      registration !== undefined && scriptPath(registration) === config.swUrl
        ? Option.some(registration)
        : Option.none(),
    ),
    Effect.orElseSucceed(Option.none),
  );

const register = (
  config: ClientBuildInfo,
): Effect.Effect<Option.Option<ServiceWorkerRegistration>> =>
  Effect.tryPromise(() =>
    navigator.serviceWorker.register(config.swUrl, {
      scope: config.scope,
      updateViaCache: 'none',
    }),
  ).pipe(
    Effect.map(Option.some),
    Effect.tapError((error) =>
      Effect.logWarning(
        'kabuki/pwa: service worker registration failed',
        error,
      ),
    ),
    Effect.orElseSucceed(Option.none),
  );

const startStatus = Effect.fnUntraced(function* (config: ClientBuildInfo) {
  if (!hasServiceWorkerApi()) return yield* unsupported;
  if (!config.enabled) {
    yield* Effect.forkScoped(unregister(config));
    return yield* unsupported;
  }
  return yield* makeStatus(
    config.update,
    yield* registered(config),
    register(config),
  );
});

export const clearRuntimeCaches: Effect.Effect<void> = Effect.suspend(() =>
  typeof caches === 'undefined'
    ? Effect.void
    : Effect.tryPromise(async () => {
        const names = await caches.keys();
        await Promise.all(
          names.filter(isRuntimeCacheName).map((name) => caches.delete(name)),
        );
      }).pipe(
        Effect.catch((error) =>
          Effect.logWarning(
            'kabuki/pwa: clearing Runtime Caches failed',
            error,
          ),
        ),
      ),
);

export class PwaClient extends Context.Service<
  PwaClient,
  StatusService & {
    readonly clearRuntimeCache: Effect.Effect<void>;
  }
>()('@kestack/kabuki/pwa/PwaClient') {
  static layer(info: ClientBuildInfo): Layer.Layer<PwaClient> {
    return Layer.effect(
      this,
      Effect.gen(function* () {
        const status = yield* startStatus(info);
        return { ...status, clearRuntimeCache: clearRuntimeCaches };
      }),
    );
  }
}
