import { Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ScreenEdges } from '../contract/index.ts';

const State = Schema.Struct({
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});

export const screenEdges = Fake.make({
  name: 'screenEdges',
  state: State,
  initial: { top: 0, right: 0, bottom: 0, left: 0 },
  controls: {
    CoverEdges: Fake.control(
      State,
      State.annotate({
        description:
          'Covers this much of the frame, as a notch or a home bar does, in pixels.',
      }),
      (edges, state) => SubscriptionRef.set(state, edges),
    ),
  },
  layer: (state) =>
    Layer.succeed(ScreenEdges)({
      covering: () => Stream.changes(SubscriptionRef.changes(state)),
    }),
});
