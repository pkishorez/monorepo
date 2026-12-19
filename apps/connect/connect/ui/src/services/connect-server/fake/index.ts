import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';

const State = Schema.Struct({
  answering: Schema.Boolean,
  version: Schema.String,
});

const answers = (answering: boolean) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, answering })),
  );

const releases = (version: string) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, version })),
  );

export const connectServer = Fake.make({
  name: 'connectServer',
  state: State,
  initial: { answering: true, version: '1.0' },
  controls: {
    StopAnswering: answers(false),
    AnswerAgain: answers(true),
    ReleaseMajor: releases('2.0'),
  },
  layer: (state) =>
    Layer.succeed(ConnectServer)({
      about: Effect.flatMap(
        SubscriptionRef.get(state),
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
