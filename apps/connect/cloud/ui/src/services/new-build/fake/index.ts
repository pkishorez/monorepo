import { Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { NewBuild } from '../contract/index.ts';

const State = Schema.Struct({ isReady: Schema.Boolean, taken: Schema.Finite });

export const newBuild = Fake.make({
  name: 'newBuild',
  state: State,
  initial: { isReady: false, taken: 0 },
  controls: {
    PublishPage: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description:
          'Publishes a newer build of this page, already on this device.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, isReady: true })),
    ),
  },
  layer: (state) =>
    Layer.succeed(NewBuild)({
      isReady: SubscriptionRef.changes(state).pipe(
        Stream.map(({ isReady }) => isReady),
        Stream.changes,
      ),
      take: SubscriptionRef.update(state, ({ taken }) => ({
        isReady: false,
        taken: taken + 1,
      })),
    }),
});
