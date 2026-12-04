import { Effect } from 'effect';
import type { Lock } from '../../shared/store/index.js';

export type BrowserLockManager = {
  request: (
    name: string,
    options:
      | { readonly mode: 'exclusive'; readonly signal: AbortSignal }
      | { readonly mode: 'exclusive'; readonly ifAvailable: true },
    callback: (lock: unknown) => Promise<void>,
  ) => Promise<unknown>;
};

type Held = { readonly release: () => void };

/**
 * Asks for the lock: at once, answering `null` when another tab holds it,
 * or waiting for it. A lock given is held until released, so no tab takes
 * it between asking and holding.
 */
const take = (
  locks: BrowserLockManager,
  name: string,
  wait: boolean,
): Effect.Effect<Held | null> =>
  Effect.callback<Held | null>((resume, signal) => {
    let acquired = false;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    void locks
      .request(
        name,
        wait
          ? { mode: 'exclusive', signal }
          : { mode: 'exclusive', ifAvailable: true },
        async (lock) => {
          if (lock === null) return resume(Effect.succeed(null));
          acquired = true;
          resume(Effect.succeed({ release }));
          await held;
        },
      )
      .catch((error: unknown) => {
        if (!acquired && !signal.aborted) resume(Effect.die(error));
      });
    return Effect.sync(() => {
      if (acquired) release();
    });
  });

/**
 * Holds the Web Lock named `name` for as long as the effect runs. It asks
 * without waiting first: one free is held from then on; one held by another
 * tab runs `waiting`, then waits for it. Interrupting the effect while it
 * waits aborts the request; ending it releases the lock, and the next tab
 * waiting takes over.
 */
export const webLocks =
  (locks: BrowserLockManager): Lock =>
  (name, effect, waiting) =>
    Effect.scoped(
      Effect.gen(function* () {
        const free = yield* Effect.acquireRelease(
          take(locks, name, false),
          (lock) => Effect.sync(() => lock?.release()),
        );
        if (free === null) {
          yield* waiting;
          yield* Effect.acquireRelease(
            take(locks, name, true),
            (lock) => Effect.sync(() => lock?.release()),
            // Waiting for the lock can take forever, so it must stay interruptible.
            { interruptible: true },
          );
        }
        return yield* effect;
      }),
    );
