import { Context, Duration, Effect } from 'effect';

const LAST_RETRY = Duration.seconds(30);

/**
 * How long a sync waits before it first tries again.
 *
 * It tries again after a failure, or a subscription that ended: in 1 second
 * unless the app's Layer says. Each failure after doubles it, up to 30
 * seconds.
 *
 * @example
 * Tasks.layer.pipe(Layer.provide(Layer.succeed(RetryAfter, Duration.millis(1))));
 */
export const RetryAfter = Context.Reference<Duration.Duration>(
  '@kestack/replica-toolkit/RetryAfter',
  { defaultValue: () => Duration.seconds(1) },
);

export const waitToRetry = (failures: number): Effect.Effect<void> =>
  Effect.flatMap(RetryAfter, (first) =>
    Effect.sleep(
      Duration.min(
        Duration.times(first, 2 ** Math.max(0, failures - 1)),
        LAST_RETRY,
      ),
    ),
  );
