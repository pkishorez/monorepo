import { Effect, Queue, Stream } from 'effect';
import { Haptics, type Pattern } from '@kestack/plugin-haptics';
import { onFeedback, type Moment } from '@kestack/web-platform/ui/foundations';
import type { Settings } from './feel.ts';
import { playSound } from './sounds.ts';

const PATTERN: Record<Moment, Pattern> = {
  press: 'tick',
  change: 'light',
  open: 'soft',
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
    if (settings.haptics && haptics._tag === 'Available')
      yield* Effect.forkChild(haptics.play(PATTERN[moment]));
    if (settings.sounds)
      yield* Effect.forkChild(
        Effect.ignore(Effect.tryPromise(() => playSound(moment))),
      );
  });
