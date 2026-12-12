import { Effect } from 'effect';
import { isRuntimeCacheName } from '../../../contract/build/index.js';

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
            'web-platform/pwa: clearing Runtime Caches failed',
            error,
          ),
        ),
      ),
);
