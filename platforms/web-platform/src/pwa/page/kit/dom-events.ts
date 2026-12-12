import { Effect } from 'effect';
import type { Scope } from 'effect';

export const listen = (
  target: EventTarget,
  type: string,
  listener: (event: Event) => void,
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.sync(() => target.addEventListener(type, listener)),
    () => Effect.sync(() => target.removeEventListener(type, listener)),
  );

export const isBrowser = (): boolean =>
  typeof window !== 'undefined' && typeof document !== 'undefined';
