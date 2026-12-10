import { Effect, Layer, SubscriptionRef } from 'effect';
import { type Copy, Offline, OfflineFailed } from '../contract/index.ts';

export const FAKE_SIZE = 48_000_000;

export const fakeOffline = (
  kept: SubscriptionRef.SubscriptionRef<ReadonlyArray<Copy>>,
): Layer.Layer<Offline> =>
  Layer.succeed(Offline, {
    copies: SubscriptionRef.changes(kept),
    keep: ({ key, title, url }) =>
      Effect.gen(function* () {
        if (url === '')
          return yield* new OfflineFailed({ why: 'Nothing to keep' });
        const shown = (copy: Copy) =>
          SubscriptionRef.update(kept, (now) => [
            ...now.filter((each) => each.key !== key),
            copy,
          ]);
        yield* shown({
          key,
          title,
          state: 'keeping',
          progress: 0.5,
          size: null,
        });
        yield* Effect.sleep('20 millis');
        yield* shown({
          key,
          title,
          state: 'kept',
          progress: 1,
          size: FAKE_SIZE,
        });
      }),
    remove: (key) =>
      SubscriptionRef.update(kept, (now) =>
        now.filter((each) => each.key !== key),
      ),
    open: (key) =>
      Effect.flatMap(SubscriptionRef.get(kept), (now) =>
        now.some((each) => each.key === key && each.state === 'kept')
          ? Effect.succeed(`blob:fake/${key}`)
          : Effect.fail(
              new OfflineFailed({ why: 'This video is not kept here' }),
            ),
      ),
    close: () => Effect.void,
  });

export const inMemory = Effect.map(
  SubscriptionRef.make<ReadonlyArray<Copy>>([]),
  fakeOffline,
);
