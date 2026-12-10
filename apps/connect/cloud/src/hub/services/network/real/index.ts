import { Effect, Layer, SubscriptionRef } from 'effect';
import { Network } from '../contract/index.ts';

const browserOnline = () =>
  typeof navigator === 'undefined' ? true : navigator.onLine;

export const networkLayer = Layer.effect(
  Network,
  Effect.gen(function* () {
    const online = yield* SubscriptionRef.make(browserOnline());
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const heard = () =>
          Effect.runFork(SubscriptionRef.set(online, browserOnline()));
        addEventListener('online', heard);
        addEventListener('offline', heard);
        return heard;
      }),
      (heard) =>
        Effect.sync(() => {
          removeEventListener('online', heard);
          removeEventListener('offline', heard);
        }),
    );
    return Network.of({
      online: SubscriptionRef.changes(online),
      retry: Effect.gen(function* () {
        if (!(yield* SubscriptionRef.get(online))) return;
        yield* SubscriptionRef.set(online, false);
        yield* SubscriptionRef.set(online, true);
      }),
    });
  }),
);
