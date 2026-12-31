import { createTransaction } from '@tanstack/db';
import { Cause, Effect, Exit } from 'effect';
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

export const optimistic = <A, E, R, E2, R2>(options: {
  readonly apply: () => void;
  readonly run: Effect.Effect<A, E, R>;
  readonly reconcile: (result: A) => Effect.Effect<void, E2, R2>;
}): Effect.Effect<A, E | E2 | ReplicaStorageError, R | R2> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      let finish: () => void = () => {};
      const finished = new Promise<void>((resolve) => (finish = resolve));
      const transaction = createTransaction({
        autoCommit: false,
        mutationFn: () => finished,
      });
      const undo = () => transaction.rollback({ isSecondaryRollback: true });
      try {
        transaction.mutate(options.apply);
      } catch (cause) {
        undo();
        return yield* threw(cause);
      }
      const result = yield* restore(options.run).pipe(
        Effect.onError(() => Effect.sync(undo)),
      );
      const settled = transaction.commit();
      yield* restore(options.reconcile(result)).pipe(
        Effect.ensuring(
          Effect.promise(() => {
            finish();
            return settled;
          }),
        ),
      );
      return result;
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

export const reconciled = <A, E, R>(
  writes: Writes,
  plan: Pick<Plan<A, E, R>, 'commit' | 'shapes'>,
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
      run: landed(plan),
      reconcile: (result) => reconciled(writes, plan, touched, result),
    });
  });
