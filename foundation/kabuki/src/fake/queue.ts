import { Effect, Scheduler } from 'effect';

/**
 * The work of an app playing a Flow, run by whoever plays it.
 *
 * Effect's own Scheduler runs a fiber's next task on a timer, at least 4ms
 * each in a browser. Here tasks wait in one line until `run` runs them all. One
 * nobody runs goes in a microtask, so the app lives on after its Flow.
 */
export interface Queue {
  readonly scheduler: Scheduler.Scheduler;
  readonly run: () => void;
  /**
   * Runs it until the app is quiet, or `within` milliseconds have passed.
   *
   * The page has a turn between runs, so promises already answered are read, and
   * WebCrypto, which works beside the page, answers what it was asked. A sleep,
   * or IndexedDB, is not waited for.
   */
  readonly settle: (within: number) => Effect.Effect<void>;
}

const turn = Effect.callback<void>((resume) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    resume(Effect.void);
  };
  port2.postMessage(null);
  return Effect.sync(() => port1.close());
});

const cryptoAnswered = Effect.suspend(() =>
  globalThis.crypto?.subtle === undefined
    ? Effect.void
    : Effect.promise(() =>
        crypto.subtle.digest('SHA-256', new Uint8Array()),
      ).pipe(Effect.andThen(turn)),
);

export const makeQueue = (): Queue => {
  const waiting = new Set<{ readonly task: () => void }>();
  let asked = false;
  let added = 0;
  const run = () => {
    for (const one of waiting) {
      waiting.delete(one);
      one.task();
    }
  };
  const add = (task: () => void) => {
    const one = { task };
    waiting.add(one);
    added++;
    if (!asked) {
      asked = true;
      queueMicrotask(() => {
        asked = false;
        run();
      });
    }
    return () => void waiting.delete(one);
  };
  const settle = (within: number) =>
    Effect.gen(function* () {
      const until = Date.now() + within;
      let before: number;
      do {
        run();
        before = added;
        yield* turn;
        if (added === before) yield* cryptoAnswered;
      } while (added !== before && Date.now() < until);
    });
  return {
    scheduler: new Scheduler.MixedScheduler('async', add),
    run,
    settle,
  };
};
