import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  FrameDrawn,
  FrameFailed,
  FrameFills,
  FrameOpening,
} from '@kestack/connect-protocol/frame';
import { Frames } from '../contract/index.ts';

const Saying = Schema.Union([
  FrameOpening,
  FrameDrawn,
  FrameFailed,
  FrameFills,
]);

const FramesFakeState = Schema.Struct({
  count: Schema.Finite,
  last: Schema.NullOr(Schema.Struct({ app: Schema.String, said: Saying })),
});
type FramesFakeState = typeof FramesFakeState.Type;

const App = Schema.Struct({ app: Schema.String });

const says = (
  state: SubscriptionRef.SubscriptionRef<FramesFakeState>,
  app: string,
  said: typeof Saying.Type,
) =>
  SubscriptionRef.update(state, ({ count }) => ({
    count: count + 1,
    last: { app, said },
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
          'The app’s page has started and says it is opening, as it does again when it reloads itself.',
      }),
      ({ app }, state) => says(state, app, { _tag: 'FrameOpening' }),
    ),
    PageDraws: Fake.control(
      FramesFakeState,
      App.annotate({
        description: 'The app’s page has drawn its first screen.',
      }),
      ({ app }, state) => says(state, app, { _tag: 'FrameDrawn' }),
    ),
    PageFills: Fake.control(
      FramesFakeState,
      Schema.Struct({ app: Schema.String, fills: Schema.Boolean }).annotate({
        description:
          'The app’s page opens something over the whole screen, or leaves it.',
      }),
      ({ app, fills }, state) =>
        says(state, app, { _tag: 'FrameFills', fills }),
    ),
    PageFails: Fake.control(
      FramesFakeState,
      Schema.Struct({ app: Schema.String, why: Schema.String }).annotate({
        description:
          'The app’s page could not start, as when its files are not kept here and no Computer answers.',
      }),
      ({ app, why }, state) => says(state, app, { _tag: 'FrameFailed', why }),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Frames,
      Frames.of({
        heard: ({ plugin }) =>
          SubscriptionRef.changes(state).pipe(
            Stream.drop(1),
            Stream.flatMap(({ last }) =>
              last !== null && last.app === plugin
                ? Stream.succeed(last.said)
                : Stream.empty,
            ),
          ),
        tell: () => Effect.void,
      }),
    ),
});
