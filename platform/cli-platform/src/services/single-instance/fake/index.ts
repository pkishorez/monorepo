import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { AlreadyRunning, SingleInstance } from '../contract/index.ts';

const State = Schema.Struct({
  running: Schema.Literals(['none', 'this one', 'another']),
});

export const singleInstance = Fake.make({
  name: 'singleInstance',
  state: State,
  initial: { running: 'none' },
  controls: {
    StartAnother: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Starts another instance, before this one claims.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, ({ running }) =>
          running === 'this one'
            ? Effect.fail('This one is running, so another would stop at once')
            : Effect.succeed({ running: 'another' as const }),
        ),
    ),
    StopAnother: Fake.control(
      State,
      Schema.Struct({}).annotate({ description: 'Stops the other instance.' }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, ({ running }) =>
          running === 'another'
            ? Effect.succeed({ running: 'none' as const })
            : Effect.fail('No other instance is running'),
        ),
    ),
  },
  layer: (state) =>
    Layer.succeed(SingleInstance)({
      claim: Effect.acquireRelease(
        SubscriptionRef.updateEffect(state, ({ running }) =>
          running === 'none'
            ? Effect.succeed({ running: 'this one' as const })
            : Effect.fail(new AlreadyRunning()),
        ),
        () => SubscriptionRef.set(state, { running: 'none' as const }),
      ),
    }),
});
