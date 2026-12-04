import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Network } from '../contract/index.ts';

const NetworkState = Schema.Struct({ online: Schema.Boolean });

export const network = Fake.make({
  name: 'network',
  state: NetworkState,
  initial: { online: true },
  controls: {
    SetOnline: Fake.control(
      NetworkState,
      Schema.Struct({ online: Schema.Boolean }).annotate({
        description:
          'Takes this phone offline while online is false, as losing its network does: the App shows the copy it saved, and every call it makes to Connect Cloud fails.',
      }),
      ({ online }, state) => SubscriptionRef.set(state, { online }),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Network,
      Effect.gen(function* () {
        yield* Effect.logDebug('kestack-fake: the network is a switch');
        const online = yield* SubscriptionRef.make(
          (yield* SubscriptionRef.get(state)).online,
        );
        yield* Effect.forkScoped(
          Stream.runForEach(SubscriptionRef.changes(state), (now) =>
            SubscriptionRef.set(online, now.online),
          ),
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
    ),
});
