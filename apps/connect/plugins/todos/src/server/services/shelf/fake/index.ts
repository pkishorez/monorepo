import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Todo } from '../../../../actions.ts';
import { Shelf, ShelfFailed } from '../contract/index.ts';

const Kept = Schema.Struct({
  todos: Schema.Array(Todo),
  slow: Schema.Boolean,
  failing: Schema.Boolean,
});

export const shelfFake = Fake.make({
  name: 'shelf',
  state: Kept,
  initial: { todos: [], slow: false, failing: false },
  controls: {
    KeepsTwo: Fake.control(Kept, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        todos: [
          { id: 'milk', title: 'Buy milk', done: false, createdAt: 2 },
          { id: 'ada', title: 'Call Ada', done: true, createdAt: 1 },
        ],
      })),
    ),
    SlowsDown: Fake.control(Kept, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, slow: true })),
    ),
    Answers: Fake.control(Kept, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, slow: false })),
    ),
    DiskFails: Fake.control(Kept, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, failing: true })),
    ),
    DiskWorks: Fake.control(Kept, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, failing: false })),
    ),
  },
  layer: (state) =>
    Layer.succeed(Shelf, {
      load: Stream.runHead(
        Stream.filter(SubscriptionRef.changes(state), ({ slow }) => !slow),
      ).pipe(
        Effect.flatMap((kept) =>
          kept._tag === 'Some' && kept.value.failing
            ? Effect.fail(new ShelfFailed({ why: 'The disk is full' }))
            : Effect.succeed(kept._tag === 'Some' ? kept.value.todos : []),
        ),
      ),
      write: (_, after) =>
        Effect.flatMap(SubscriptionRef.get(state), ({ failing }) =>
          failing
            ? Effect.fail(new ShelfFailed({ why: 'The disk is full' }))
            : SubscriptionRef.update(state, (now) => ({
                ...now,
                todos: after,
              })),
        ),
    }),
});
