import { Effect, Queue, Stream } from 'effect';
import { Haptics, type Pattern } from '@kestack/plugin-haptics';
import { onFeedback, type Moment } from '@kestack/web-platform/ui/foundations';
import type { Settings } from './feel.ts';
import { playSound } from './sounds.ts';

const PATTERN: Record<Moment, Pattern> = {
  press: 'tick',
  change: 'light',
  pass: 'heavy',
  sent: 'medium',
  done: 'success',
  ask: 'attention',
  fail: 'error',
};

export const moments: Stream.Stream<Moment> = Stream.callback<Moment>((queue) =>
  Effect.acquireRelease(
    Effect.sync(() =>
      onFeedback((moment) => {
        Queue.offerUnsafe(queue, moment);
      }),
    ),
    (stop) => Effect.sync(stop),
  ),
);

export const playMoment = (moment: Moment, settings: Settings) =>
  Effect.gen(function* () {
    const haptics = yield* Haptics;
    if (
      haptics._tag === 'Available' &&
      (moment !== 'press' || settings.isTapping)
    )
      yield* Effect.forkChild(haptics.play(PATTERN[moment]));
    yield* Effect.ignore(
      Effect.tryPromise(() => playSound(moment, settings.sound)),
    );
  });
