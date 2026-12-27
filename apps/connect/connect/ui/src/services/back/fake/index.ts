import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Back } from '../contract/index.ts';

const State = Schema.Struct({
  opened: Schema.Int,
  waiting: Schema.Array(Schema.Int),
});

export const back = Fake.make({
  name: 'back',
  state: State,
  initial: { opened: 0, waiting: [] },
  controls: {
    PressBack: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description:
          'Presses the Back button of the phone or the browser: what was opened last hears it.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          waiting: now.waiting.slice(0, -1),
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(Back)({
      pressed: Effect.acquireUseRelease(
        SubscriptionRef.modify(state, ({ opened, waiting }) => [
          opened,
          { opened: opened + 1, waiting: [...waiting, opened] },
        ]),
        (mine) => Fake.until(state, ({ waiting }) => !waiting.includes(mine)),
        (mine) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            waiting: now.waiting.filter((one) => one !== mine),
          })),
      ).pipe(Effect.asVoid),
    }),
});
