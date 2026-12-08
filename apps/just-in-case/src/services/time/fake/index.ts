import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { DAY } from '../../../server/rpc/contract/index.ts';
import { Time } from '../contract/index.ts';

const STORY_START = Date.UTC(2026, 11, 8, 9, 0);

const TICK = '15 seconds';

const TimeState = Schema.Struct({ passedDays: Schema.Finite });

export const time = Fake.make({
  name: 'time',
  state: TimeState,
  initial: { passedDays: 0 },
  controls: {
    TimePasses: Fake.control(
      TimeState,
      Schema.Struct({ days: Schema.Finite }).annotate({
        description:
          'Days go by for everyone at once, the author and the people they wrote to: a fraction is part of a day. The app sees the new time at once, as if it had been left open.',
      }),
      ({ days }, state) =>
        days > 0
          ? SubscriptionRef.update(state, ({ passedDays }) => ({
              passedDays: passedDays + days,
            }))
          : Effect.fail('Time only moves forward: give more than 0 days.'),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Time,
      Effect.gen(function* () {
        const playing = yield* FakeWorld.Playing;
        const nowOf = (passedDays: number) =>
          (playing ? STORY_START : Date.now()) + passedDays * DAY;
        const now = Effect.map(SubscriptionRef.get(state), ({ passedDays }) =>
          nowOf(passedDays),
        );
        const jumps = SubscriptionRef.changes(state).pipe(
          Stream.map(({ passedDays }) => nowOf(passedDays)),
        );
        return Time.of({
          now,
          changes: playing
            ? jumps
            : Stream.merge(
                jumps,
                Stream.mapEffect(Stream.tick(TICK), () => now),
              ),
        });
      }),
    ),
});
