import { Effect, Semaphore } from 'effect';

export type Locks = Map<
  string,
  { readonly lock: Semaphore.Semaphore; holders: number }
>;

export const oneAtATimeIn =
  (locks: Locks) =>
  (name: string) =>
  <A, E>(work: Effect.Effect<A, E>) =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        const held = locks.get(name) ?? {
          lock: Semaphore.makeUnsafe(1),
          holders: 0,
        };
        locks.set(name, held);
        held.holders += 1;
        return held;
      }),
      ({ lock }) => lock.withPermit(Effect.uninterruptible(work)),
      (held) =>
        Effect.sync(() => {
          held.holders -= 1;
          if (held.holders === 0) locks.delete(name);
        }),
    );
