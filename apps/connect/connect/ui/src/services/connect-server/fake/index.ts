import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';

const State = Schema.Struct({
  answering: Schema.Boolean,
  held: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const connectServer = Fake.make({
  name: 'connectServer',
  state: State,
  initial: { answering: true, held: false },
  controls: {
    StopAnswering: change(
      { answering: false },
      'Stops answering, as a Connect server that is down.',
    ),
    AnswerAgain: change({ answering: true }, 'Answers again.'),
    HoldAnswers: change(
      { held: true },
      'Keeps every answer back, until it lets them go.',
    ),
    LetAnswersGo: change(
      { held: false },
      'Gives the answers held back, and answers at once again.',
    ),
  },
  layer: (state) =>
    Layer.succeed(ConnectServer)({
      hello: ({ address }) =>
        Effect.flatMap(
          Fake.until(state, ({ held }) => !held),
          ({ answering }) =>
            answering
              ? Effect.succeed(`Hello from ${address}`)
              : Effect.fail(
                  new ConnectServerUnreachable({
                    message: `Could not open a connection to ${address}`,
                  }),
                ),
        ),
    }),
});
