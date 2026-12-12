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
            { interruptible: true },
          );
        }
        return yield* effect;
      }),
    );
