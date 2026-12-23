import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppStorage, NotCleared } from '../contract/index.ts';
import type { Owner } from '../contract/index.ts';

const State = Schema.Struct({
  cleared: Schema.Array(Schema.String),
  held: Schema.Boolean,
  isStuck: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const appStorage = Fake.make({
  name: 'appStorage',
  state: State,
  initial: { cleared: [], held: false, isStuck: false },
  controls: {
    HoldClearing: change(
      { held: true },
      'Keeps every deletion of an App’s data waiting, until they are let go.',
    ),
    LetClearingGo: change({ held: false }, 'Lets the deletions held finish.'),
    BreakClearing: change(
      { isStuck: true },
      'Makes this browser refuse to delete an App’s data.',
    ),
    MendClearing: change(
      { isStuck: false },
      'Lets this browser delete an App’s data again.',
    ),
  },
  layer: (state) =>
    Layer.sync(AppStorage)(() => {
      const memory = ReplicaMemory.shared();
      const storage = ({ account, app }: Owner) =>
        memory.layer({ prefix: JSON.stringify([account, app]) });
      return {
        storage,
        clear: (owner) =>
          Effect.gen(function* () {
            const { isStuck } = yield* Fake.until(state, ({ held }) => !held);
            if (isStuck)
              return yield* new NotCleared({
                message: 'This browser did not delete it',
              });
            yield* Effect.flatMap(ReplicaStorage, ({ remove }) =>
              remove(''),
            ).pipe(
              Effect.provide(storage(owner)),
              Effect.mapError(({ message }) => new NotCleared({ message })),
            );
            yield* SubscriptionRef.update(state, (now) => ({
              ...now,
              cleared: [...now.cleared, `${owner.account} ${owner.app}`],
            }));
          }),
      };
    }),
});
