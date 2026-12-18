import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { TodosServer, TodosServerUnreachable } from '../contract/index.ts';

const State = Schema.Struct({ answering: Schema.Boolean });

const answers = (answering: boolean) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.set(state, { answering }),
  );

export const todosServer = Fake.make({
  name: 'todosServer',
  state: State,
  initial: { answering: true },
  controls: { StopAnswering: answers(false), AnswerAgain: answers(true) },
  layer: (state) =>
    Layer.succeed(TodosServer)({
      about: Effect.flatMap(SubscriptionRef.get(state), ({ answering }) =>
        answering
          ? Effect.succeed({
              name: 'Todos server',
              version: '0.0.0',
              description: 'A fake one, in this process',
            })
          : Effect.fail(new TodosServerUnreachable()),
      ),
    }),
});
