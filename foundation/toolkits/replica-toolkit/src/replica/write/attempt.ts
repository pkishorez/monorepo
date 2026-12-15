import { createTransaction } from '@tanstack/db';
import { Cause, Effect, Exit, Fiber } from 'effect';
import { ReplicaStorageError } from '../../contract/index.js';
import type { Target } from '../../contract/index.js';
import { commitHandles, optimisticHandles, refreshAll } from './handles.js';
import type { Shapes, Writes } from './handles.js';
import { Ledger } from './ledger.js';

type Handles = Readonly<Record<string, unknown>>;

export interface Plan<A, E, R> {
  readonly id: string;
  readonly shapes: Shapes;
  readonly optimistic: (handles: Handles) => void;
  readonly backend: Effect.Effect<A, E, R>;
  readonly commit: ((result: A, handles: Handles) => void) | undefined;
}

const threw = (cause: unknown) =>
  new ReplicaStorageError({ message: 'its optimistic changes threw', cause });

export const optimistic = <A, E, R>(options: {
  readonly apply: () => void;
  readonly run: Effect.Effect<A, E, R>;
}): Effect.Effect<A, E | ReplicaStorageError, R> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      let fiber: Fiber.Fiber<A, E> | null = null;
      const transaction = createTransaction({
        autoCommit: false,
        mutationFn: async () => {
          if (fiber === null) throw new Error('the mutation never ran');
          const outcome = await Effect.runPromise(Fiber.await(fiber));
          if (Exit.isFailure(outcome)) throw Cause.squash(outcome.cause);
        },
      });
      try {
        transaction.mutate(options.apply);
      } catch (cause) {
        transaction.rollback();
        return yield* threw(cause);
      }
      if (transaction.mutations.length === 0) {
        transaction.rollback();
        return yield* restore(options.run);
      }
      const running = yield* Effect.forkChild(restore(options.run), {
        startImmediately: true,
      });
      fiber = running;
      const settled = transaction.commit().then(
        () => undefined,
        () => undefined,
      );
      yield* restore(Effect.promise(() => settled)).pipe(
        Effect.onInterrupt(() =>
          Fiber.interrupt(running).pipe(
            Effect.andThen(Effect.promise(() => settled)),
          ),
        ),
      );
      const ended = yield* Fiber.await(running);
      return yield* ended;
    }),
  );

const landed = <A, E, R>(plan: Plan<A, E, R>) =>
  plan.backend.pipe(
    Effect.onExit((exit) =>
      Exit.isSuccess(exit) ? Ledger.settle(plan.id) : Effect.void,
    ),
  );

const committed = <A>(
  writes: Writes,
  commit: (result: A, handles: Handles) => void,
  shapes: Shapes,
  touched: Map<string, Target>,
  result: A,
) =>
  Effect.suspend(() => {
    const work: Array<Effect.Effect<void, ReplicaStorageError>> = [];
    commit(result, commitHandles(writes, shapes, touched, work));
    return Effect.all(work, { discard: true });
  });

const reconciled = <A, E, R>(
  writes: Writes,
  plan: Plan<A, E, R>,
  touched: Map<string, Target>,
  result: A,
) =>
  (plan.commit === undefined
    ? refreshAll(touched)
    : committed(writes, plan.commit, plan.shapes, touched, result)
  ).pipe(
    Effect.catchCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.failCause(cause)
        : refreshAll(touched),
    ),
  );

export const attempt = <A, E, R>(writes: Writes, plan: Plan<A, E, R>) =>
  Effect.suspend(() => {
    const touched = new Map<string, Target>();
    return optimistic({
      apply: () =>
        plan.optimistic(optimisticHandles(writes, plan.shapes, touched)),
      run: Effect.tap(landed(plan), (result) =>
        reconciled(writes, plan, touched, result),
      ),
    });
  });
