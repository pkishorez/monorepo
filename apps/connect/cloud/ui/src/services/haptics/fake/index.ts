import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Haptics, HapticsUnavailable } from '../contract/index.ts';

const State = Schema.Struct({
  played: Schema.Array(Schema.String),
  available: Schema.Boolean,
  held: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const haptics = Fake.make({
  name: 'haptics',
  state: State,
  initial: { played: [], available: true, held: false },
  controls: {
    TakeHapticsAway: change(
      { available: false },
      'Makes this device one with nothing to feel a haptic with.',
    ),
    GiveHapticsBack: change(
      { available: true },
      'Lets this device play haptics again.',
    ),
    HoldHaptics: change(
      { held: true },
      'Keeps every haptic waiting to play, until they are let go.',
    ),
    LetHapticsGo: change(
      { held: false },
      'Plays every haptic held, and each new one at once.',
    ),
  },
  layer: (state) =>
    Layer.succeed(Haptics)({
      play: (pattern) =>
        Effect.gen(function* () {
          const { available } = yield* Fake.until(state, ({ held }) => !held);
          if (!available)
            return yield* new HapticsUnavailable({
              message: 'This device has nothing to feel a haptic with',
            });
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            played: [...now.played, pattern],
          }));
        }),
    }),
});
