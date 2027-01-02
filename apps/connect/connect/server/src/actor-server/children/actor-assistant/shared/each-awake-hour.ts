import { Clock, Effect } from 'effect';

const HOUR = 3_600_000;

const LOOKS_EVERY = 30_000;

const awakeForAnHour = Effect.gen(function* () {
  let before = yield* Clock.currentTimeMillis;
  let awake = 0;
  while (awake < HOUR) {
    yield* Effect.sleep(LOOKS_EVERY);
    const now = yield* Clock.currentTimeMillis;
    const passed = now - before;
    const hasSlept = passed < 0 || passed > 2 * LOOKS_EVERY;
    awake = hasSlept ? 0 : awake + LOOKS_EVERY;
    before = now;
  }
});

export const eachAwakeHour = <E, R>(work: Effect.Effect<void, E, R>) =>
  Effect.forever(Effect.andThen(awakeForAnHour, work));
