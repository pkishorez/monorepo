import { Effect, Queue, Stream } from 'effect';
import { onFeedback, type Moment } from '@kestack/web-platform/ui/foundations';
import type { Pattern } from './patterns.ts';

export const MOMENT_PATTERNS: Record<Moment, Pattern> = {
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
