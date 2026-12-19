import { Effect, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { computerNamed } from '../shared/index.ts';

const State = Schema.Struct({ name: Schema.String });

export const computer = Fake.make({
  name: 'computer',
  state: State,
  initial: { name: 'Ada-MacBook' },
  controls: {
    Rename: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }).annotate({
        description: 'Gives the computer another name.',
      }),
      ({ name }, state) => SubscriptionRef.set(state, { name }),
    ),
  },
  layer: (state) =>
    computerNamed(Effect.map(SubscriptionRef.get(state), ({ name }) => name)),
});
