import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';

const State = Schema.Struct({ answering: Schema.Boolean });

const answers = (answering: boolean) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.set(state, { answering }),
  );

export const connectServer = Fake.make({
  name: 'connectServer',
  state: State,
  initial: { answering: true },
  controls: { StopAnswering: answers(false), AnswerAgain: answers(true) },
  layer: (state) =>
    Layer.succeed(ConnectServer)({
      about: Effect.flatMap(SubscriptionRef.get(state), ({ answering }) =>
        answering
          ? Effect.succeed({
              name: 'Connect server',
              version: '0.0.0',
              description: 'A fake one, in this process',
            })
          : Effect.fail(new ConnectServerUnreachable()),
      ),
    }),
});
