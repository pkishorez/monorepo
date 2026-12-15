import { Context, Duration } from 'effect';

/**
 * How long a Strategy waits before it first tries again.
 *
 * It tries again after a failure, or a subscription that ended: in 1 second
 * unless the app's Layer says.
 * Each failure after doubles it, up to 30 seconds.
 */
export const RetryAfter = Context.Reference<Duration.Duration>(
  '@kestack/std-toolkit/replica/RetryAfter',
  { defaultValue: () => Duration.seconds(1) },
);
