import { Effect, type Context } from 'effect';
import { OperationFailure } from '../std-table/index.js';

export const inOneTab = <A, E, R>(
  name: string,
  work: Effect.Effect<A, E, R>,
): Effect.Effect<A, E | OperationFailure, R> => {
  const locks = globalThis.navigator?.locks as LockManager | undefined;
  if (locks === undefined) return work;
  return Effect.contextWith((context: Context.Context<R>) =>
    Effect.tryPromise({
      try: (signal) =>
        locks.request(name, { signal }, () =>
          Effect.runPromiseExitWith(context)(work, { signal }),
        ),
      catch: (cause) => new OperationFailure({ cause }),
    }),
  ).pipe(Effect.flatten);
};
