import {
  Clock,
  Context,
  Duration,
  Effect,
  Layer,
  Schema,
  SubscriptionRef,
} from 'effect';
import { Fake } from '@kestack/kabuki/fake';

export class ComputerClock extends Context.Service<
  ComputerClock,
  Clock.Clock
>()('ConnectWorld/ComputerClock') {}

const State = Schema.Struct({ slept: Schema.Finite });

const clockAhead = (
  state: SubscriptionRef.SubscriptionRef<typeof State.Type>,
  real: Clock.Clock,
): Clock.Clock => {
  const slept = () => SubscriptionRef.getUnsafe(state).slept;
  const now = () => real.currentTimeMillisUnsafe() + slept();
  const nanos = () =>
    real.currentTimeNanosUnsafe() + BigInt(slept()) * 1_000_000n;
  const sleep = (millis: number): Effect.Effect<void> =>
    Effect.suspend(() => {
      const [from, before] = [now(), slept()];
      return Effect.raceFirst(
        real.sleep(Duration.millis(millis)),
        Fake.until(state, (one) => one.slept !== before),
      ).pipe(
        Effect.andThen(
          Effect.suspend(() => {
            const left = millis - (now() - from);
            return left > 0 ? sleep(left) : Effect.void;
          }),
        ),
      );
    });
  return {
    currentTimeMillisUnsafe: now,
    currentTimeMillis: Effect.sync(now),
    currentTimeNanosUnsafe: nanos,
    currentTimeNanos: Effect.sync(nanos),
    monotonicTimeNanosUnsafe: () => real.monotonicTimeNanosUnsafe(),
    monotonicTimeNanos: real.monotonicTimeNanos,
    sleep: (duration) => sleep(Duration.toMillis(duration)),
  };
};

export const clock = Fake.make({
  name: 'clock',
  state: State,
  initial: { slept: 0 },
  controls: {
    SleepFor: Fake.control(
      State,
      Schema.Struct({ days: Schema.Finite }).annotate({
        description:
          'Puts this Computer to sleep for so many days, and wakes it.',
      }),
      ({ days }, state) =>
        SubscriptionRef.update(state, ({ slept }) => ({
          slept: slept + Duration.toMillis(Duration.days(days)),
        })),
    ),
  },
  layer: (state) =>
    Layer.effect(ComputerClock)(
      Effect.map(Clock.Clock, (real) => clockAhead(state, real)),
    ),
});
