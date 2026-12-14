import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Entry } from '../../../../actions.ts';
import { Journal } from '../contract/index.ts';

const World = Schema.Struct({ entries: Schema.Array(Entry) });

export const journalFake = Fake.make({
  name: 'journal',
  state: World,
  initial: { entries: [] },
  controls: {},
  layer: (state) =>
    Layer.succeed(Journal, {
      load: Effect.map(SubscriptionRef.get(state), ({ entries }) => entries),
      save: (entry) =>
        SubscriptionRef.update(state, (now) => ({
          entries: [...now.entries.filter(({ id }) => id !== entry.id), entry],
        })),
    }),
});
