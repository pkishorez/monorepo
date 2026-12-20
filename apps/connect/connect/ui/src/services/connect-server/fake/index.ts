import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';

const State = Schema.Struct({
  answering: Schema.Boolean,
  version: Schema.String,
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
  initial: { answering: true, version: '1.0', held: false },
  controls: {
    StopAnswering: change(
      { answering: false },
      'Stops answering, as a Connect server that is down.',
    ),
    AnswerAgain: change({ answering: true }, 'Answers again.'),
    ReleaseMajor: change(
      { version: '2.0' },
      'Releases a Connect server this Connect UI is too old for.',
    ),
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
      about: Effect.flatMap(
        Fake.until(state, ({ held }) => !held),
        ({ answering, version }) =>
          answering
            ? Effect.succeed(
                checkAbout('1.0')({
                  name: 'Connect server',
                  version,
                  description: 'A fake one, in this process',
                }),
              )
            : Effect.fail(new ConnectServerUnreachable()),
      ),
    }),
});
