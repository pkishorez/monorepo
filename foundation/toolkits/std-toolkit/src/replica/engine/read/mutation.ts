import { createOptimisticAction, type Transaction } from '@tanstack/db';
import { Cause, Effect, Exit } from 'effect';
import {
  ReplicaError,
  type IdsOf,
  type MutationOptions,
  type Uses,
  type Wire,
} from '../../shared/define/index.js';
import { instanceOf, type Instance } from '../shared/instance/index.js';

/** A write over Replicas, as `Replica.mutation` gives it: a function from its args to an Effect. */
export interface ReplicaMutation<Args, A, E, R> {
  (args: Args): Effect.Effect<A, E | ReplicaError, R>;
  readonly name: string;
}

const homeOf = (instances: ReadonlyArray<Instance>, entity: Wire) => {
  let best: Instance | undefined;
  let fit = 0;
  for (const instance of instances) {
    const fits = instance.fits(entity);
    if (fits > fit) {
      best = instance;
      fit = fits;
    }
  }
  return best;
};

const keepIn = (
  instances: ReadonlyArray<Instance>,
  answer: ReadonlyArray<Wire>,
) =>
  Effect.gen(function* () {
    const kept = new Map<Instance, Wire[]>();
    for (const entity of answer) {
      const home = homeOf(instances, entity);
      if (home === undefined)
        return yield* new ReplicaError({
          message: `No Instance it changes holds ${entity.meta._e}: name it in \`into\``,
        });
      kept.set(home, [...(kept.get(home) ?? []), entity]);
    }
    for (const [instance, entities] of kept) yield* instance.keep(entities);
  });

const instancesOf = (made: ReadonlyArray<object>) =>
  made.flatMap((each) => {
    const instance = instanceOf(each);
    return instance ? [instance] : [];
  });

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const make = <
  const U extends Uses,
  Args,
  A extends ReadonlyArray<Wire>,
  E = never,
  R = never,
>(
  name: string,
  options: MutationOptions<U, Args, A, E, R>,
): ReplicaMutation<Args, A, E, R | IdsOf<U>> => {
  const mutation = (args: Args) =>
    Effect.gen(function* () {
      for (const replica of options.uses) yield* replica;
      const context = yield* Effect.context<R>();
      const held = new Map<Instance, () => void>();
      const hold = (instances: ReadonlyArray<Instance>) => {
        for (const instance of instances)
          if (!held.has(instance)) held.set(instance, instance.hold());
      };
      const letGo = Effect.sync(() => {
        for (const release of held.values()) release();
        held.clear();
      });
      const failed = (what: string) => (cause: unknown) =>
        new ReplicaError({
          message: `${name}: ${what}: ${messageOf(cause)}`,
          cause,
        });
      const write = (instances: ReadonlyArray<Instance>) =>
        options
          .run(args)
          .pipe(Effect.tap((answer) => keepIn(instances, answer)));

      return yield* Effect.gen(function* () {
        const into = options.into
          ? yield* Effect.try({
              try: () => instancesOf(options.into!(args)),
              catch: failed('its `into` failed'),
            })
          : null;
        if (into) hold(into);

        let outcome: Exit.Exit<A, E | ReplicaError> | null = null;
        const changedBy = (transaction: Transaction) => [
          ...new Set(
            instancesOf(
              transaction.mutations.map(({ collection }) => collection),
            ),
          ),
        ];
        const action = createOptimisticAction<Args>({
          onMutate: (given) => options.optimistic?.(given),
          mutationFn: async (_given, { transaction }) => {
            const changed = changedBy(transaction);
            hold(changed);
            outcome = await Effect.runPromiseExitWith(context)(
              write(into ?? changed),
            );
            if (Exit.isFailure(outcome)) throw Cause.squash(outcome.cause);
          },
        });
        let transaction: Transaction;
        try {
          transaction = action(args);
        } catch (cause) {
          return yield* failed('its Optimistic Changes failed')(cause);
        }
        hold(changedBy(transaction));
        if (transaction.mutations.length === 0) return yield* write(into ?? []);
        yield* Effect.promise(() =>
          transaction.when('settled').then(
            () => undefined,
            () => undefined,
          ),
        );
        const ended = outcome as Exit.Exit<A, E | ReplicaError> | null;
        if (ended === null)
          return yield* new ReplicaError({ message: `${name} never ran` });
        return yield* ended;
      }).pipe(Effect.ensuring(letGo));
    });
  return Object.defineProperty(mutation, 'name', { value: name }) as never;
};

export const Mutation = { make };
