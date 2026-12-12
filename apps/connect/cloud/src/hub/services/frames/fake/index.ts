import { Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { type FrameEvent, Frames } from '../contract/index.ts';

const Event = Schema.Union([
  Schema.TaggedStruct('Connected', {}),
  Schema.TaggedStruct('Ready', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
  Schema.TaggedStruct('Fills', { fills: Schema.Boolean }),
]);

const FramesFakeState = Schema.Struct({
  count: Schema.Finite,
  last: Schema.NullOr(Schema.Struct({ app: Schema.String, event: Event })),
});
type FramesFakeState = typeof FramesFakeState.Type;

const App = Schema.Struct({ app: Schema.String });

const says = (
  state: SubscriptionRef.SubscriptionRef<FramesFakeState>,
  app: string,
  event: FrameEvent,
) =>
  SubscriptionRef.update(state, ({ count }) => ({
    count: count + 1,
    last: { app, event },
  }));

export const frames = Fake.make({
  name: 'frames',
  state: FramesFakeState,
  initial: { count: 0, last: null },
  controls: {
    PageOpens: Fake.control(
      FramesFakeState,
      App.annotate({
        description:
          'The app’s page has started and connected its port, as it does again when it reloads itself.',
      }),
      ({ app }, state) => says(state, app, { _tag: 'Connected' }),
    ),
    PageDraws: Fake.control(
      FramesFakeState,
      App.annotate({
        description: 'The app’s page has drawn its first screen.',
      }),
      ({ app }, state) => says(state, app, { _tag: 'Ready' }),
    ),
    PageFills: Fake.control(
      FramesFakeState,
      Schema.Struct({ app: Schema.String, fills: Schema.Boolean }).annotate({
        description:
          'The app’s page opens something over the whole screen, or leaves it.',
      }),
      ({ app, fills }, state) => says(state, app, { _tag: 'Fills', fills }),
    ),
    PageFails: Fake.control(
      FramesFakeState,
      Schema.Struct({ app: Schema.String, why: Schema.String }).annotate({
        description:
          'The app’s page could not start, as when its files are not kept here and no Computer answers.',
      }),
      ({ app, why }, state) => says(state, app, { _tag: 'Failed', why }),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Frames,
      Frames.of({
        events: ({ plugin }) =>
          SubscriptionRef.changes(state).pipe(
            Stream.drop(1),
            Stream.flatMap(({ last }) =>
              last !== null && last.app === plugin
                ? Stream.succeed(last.event)
                : Stream.empty,
            ),
          ),
      }),
    ),
});
