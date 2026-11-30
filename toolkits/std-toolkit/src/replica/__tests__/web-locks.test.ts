import { Effect, Fiber } from 'effect';
import { expect, it } from 'vitest';
import { webLocks, type BrowserLockManager } from '../store/idb/web-locks.js';

/*
 * A scope's Web Lock: a tab that finds another holding it is told so, and
 * waits; one that finds it free holds it from that moment, so no tab takes
 * it in between.
 */

/** One lock, as the browser gives it: held by one at a time, the rest in line. */
const makeLocks = () => {
  let held = false;
  const line: Array<() => void> = [];
  const take = () =>
    new Promise<void>((resolve) => {
      if (!held) {
        held = true;
        resolve();
      } else line.push(resolve);
    });
  const free = () => {
    const next = line.shift();
    if (next) next();
    else held = false;
  };
  /** Runs after each ask that did not wait, as it lets go. */
  let afterAsking = () => {};
  const locks: BrowserLockManager = {
    request: async (_name, options, callback) => {
      if ('ifAvailable' in options) {
        if (held) return callback(null);
        held = true;
        try {
          return await callback({});
        } finally {
          free();
          afterAsking();
        }
      }
      await take();
      try {
        return await callback({});
      } finally {
        free();
      }
    },
  };
  return {
    locks,
    take,
    whenAsked: (run: () => void) => {
      afterAsking = run;
    },
  };
};

it('never waits untold: another tab taking the lock right after this one found it free cannot slip in', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const { locks, take, whenAsked } = makeLocks();
      // Another tab asks for the lock the moment this one is done asking.
      whenAsked(() => void take());
      let ran = false;
      let waited = false;
      const fiber = yield* webLocks(locks)(
        'scope',
        Effect.sync(() => {
          ran = true;
        }),
        Effect.sync(() => {
          waited = true;
        }),
      ).pipe(Effect.forkChild);
      yield* Effect.sleep('20 millis');
      // It either holds the lock and runs, or knows the other tab fetches.
      expect(ran || waited).toBe(true);
      yield* Fiber.interrupt(fiber);
    }),
  ));

it('is told another tab holds the lock, and runs once that tab lets go', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const { locks } = makeLocks();
      let release = () => {};
      void locks.request(
        'scope',
        { mode: 'exclusive', signal: new AbortController().signal },
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          }),
      );
      let ran = false;
      let waited = false;
      const fiber = yield* webLocks(locks)(
        'scope',
        Effect.sync(() => {
          ran = true;
        }),
        Effect.sync(() => {
          waited = true;
        }),
      ).pipe(Effect.forkChild);
      yield* Effect.sleep('10 millis');
      expect({ ran, waited }).toEqual({ ran: false, waited: true });
      release();
      yield* Fiber.join(fiber);
      expect(ran).toBe(true);
    }),
  ));
