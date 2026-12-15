import { Effect } from 'effect';
import type { Scope } from 'effect';
import type { Lock } from '../../contract/index.js';

export type LockMode = 'shared' | 'exclusive';

export interface Locks {
  readonly take: (
    name: string,
    mode: LockMode,
    wait: boolean,
  ) => Effect.Effect<(() => void) | null>;
}

export const holding = <A, E, R>(
  locks: Locks,
  name: string,
  mode: LockMode,
  wait: boolean,
  use: (held: boolean) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.flatMap(restore(locks.take(name, mode, wait)), (release) =>
      Effect.ensuring(
        restore(use(release !== null)),
        Effect.sync(() => release?.()),
      ),
    ),
  );

export const held = (
  locks: Locks,
  name: string,
  mode: LockMode,
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.asVoid(
    Effect.acquireRelease(
      locks.take(name, mode, true),
      (release) => Effect.sync(() => release?.()),
      { interruptible: true },
    ),
  );

export const exclusive =
  (locks: Locks, scope: string): Lock =>
  (name, effect, whileWaiting) => {
    const full = `${scope}/lock/${name}`;
    return holding(locks, full, 'exclusive', false, (free) =>
      free
        ? effect
        : Effect.andThen(
            whileWaiting ?? Effect.void,
            holding(locks, full, 'exclusive', true, () => effect),
          ),
    );
  };
