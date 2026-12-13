import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Todo } from '../../../../actions.ts';
import { Shelf } from '../contract/index.ts';

const Kept = Schema.Struct({
  todos: Schema.Array(Todo),
  slow: Schema.Boolean,
});

export const shelfFake = Fake.make({
  name: 'shelf',
  state: Kept,
  initial: { todos: [], slow: false },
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
  },
  layer: (state) =>
    Layer.succeed(Shelf, {
      load: Stream.runHead(
        Stream.filter(SubscriptionRef.changes(state), ({ slow }) => !slow),
      ).pipe(
        Effect.map((kept) => (kept._tag === 'Some' ? kept.value.todos : [])),
      ),
      write: (_, after) =>
        SubscriptionRef.update(state, (now) => ({ ...now, todos: after })),
    }),
});
