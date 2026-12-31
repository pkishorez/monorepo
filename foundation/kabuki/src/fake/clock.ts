import { Duration, Effect } from 'effect';
import type { Clock } from 'effect';

const LONGEST_TIMER = 2 ** 31 - 1;

interface Sleeping {
  readonly until: number;
  readonly wake: () => void;
}

/**
 * The time of a Fake World while it plays: its app, its servers and its Fakes
 * all sleep on this one.
 *
 * It follows real time at a speed: 1 is real time, 2 twice as fast, 0 stands
 * still, and then `forward` moves it by hand.
 */
export interface WorldClock extends Clock.Clock {
  readonly now: () => number;
  readonly speed: () => number;
  readonly setSpeed: (speed: number) => void;
  /**
   * Moves the time on by at most this many milliseconds, and wakes what sleeps
   * until then.
   *
   * It stops at the first of them, so what they do comes in order.
   */
  readonly forward: (most: number) => void;
}

export const makeClock = (): WorldClock => {
  const started = Date.now();
  const sleeping: Array<Sleeping> = [];
  let speed = 1;
  let base = started;
  let since = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const now = () => base + (performance.now() - since) * speed;
  const settleAt = (time: number) => {
    base = time;
    since = performance.now();
  };
  const wakeUntil = (time: number) => {
    while (sleeping[0] !== undefined && sleeping[0].until <= time)
      sleeping.shift()!.wake();
  };
  const arm = () => {
    clearTimeout(timer);
    timer = undefined;
    const first = sleeping[0];
    if (speed === 0 || first === undefined) return;
    timer = setTimeout(
      () => {
        wakeUntil(now());
        arm();
      },
      Math.min(
        LONGEST_TIMER,
        Math.max(0, Math.ceil((first.until - now()) / speed)),
      ),
    );
  };

  const sleep = (duration: Duration.Duration) => {
    const millis = Duration.toMillis(duration);
    if (millis <= 0) return Effect.yieldNow;
    if (!Number.isFinite(millis)) return Effect.never;
    return Effect.callback<void>((resume) => {
      const one: Sleeping = {
        until: now() + millis,
        wake: () => resume(Effect.void),
      };
      const after = sleeping.findIndex(({ until }) => until > one.until);
      sleeping.splice(after === -1 ? sleeping.length : after, 0, one);
      if (sleeping[0] === one) arm();
      return Effect.sync(() => {
        const at = sleeping.indexOf(one);
        if (at === -1) return;
        sleeping.splice(at, 1);
        if (at === 0) arm();
      });
    });
  };

  const nanos = () => BigInt(Math.round(now() * 1_000)) * 1_000n;
  const passed = () => BigInt(Math.round((now() - started) * 1_000_000));

  return {
    now,
    speed: () => speed,
    setSpeed: (next) => {
      settleAt(now());
      speed = next;
      arm();
    },
    forward: (most) => {
      const from = now();
      const to = Math.max(
        from,
        Math.min(from + most, sleeping[0]?.until ?? Number.POSITIVE_INFINITY),
      );
      settleAt(to);
      wakeUntil(to);
      arm();
    },
    currentTimeMillisUnsafe: () => Math.floor(now()),
    currentTimeMillis: Effect.sync(() => Math.floor(now())),
    currentTimeNanosUnsafe: nanos,
    currentTimeNanos: Effect.sync(nanos),
    monotonicTimeNanosUnsafe: passed,
    monotonicTimeNanos: Effect.sync(passed),
    sleep,
  };
};
