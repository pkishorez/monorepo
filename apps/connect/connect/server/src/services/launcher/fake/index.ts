import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Fake } from '@kestack/kabuki/fake';
import { Launcher, LauncherUnreachable } from '../contract/index.ts';

const State = Schema.Struct({
  answering: Schema.Boolean,
  version: Schema.String,
  connectIsReady: Schema.Boolean,
});

const answers = (answering: boolean) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, answering })),
  );

const releases = (version: string) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, version })),
  );

export const launcher = Fake.make({
  name: 'launcher',
  state: State,
  initial: { answering: true, version: '1.0', connectIsReady: false },
  controls: {
    StopAnswering: answers(false),
    AnswerAgain: answers(true),
    ReleaseMajor: releases('2.0'),
  },
  layer: (state) =>
    Layer.succeed(Launcher)({
      about: Effect.flatMap(
        SubscriptionRef.get(state),
        ({ answering, version }) =>
          answering
            ? Effect.succeed(
                checkAbout('1.0')({
                  name: 'Launcher',
                  version,
                  description: 'A fake one, in this process',
                }),
              )
            : Effect.fail(new LauncherUnreachable()),
      ),
      reportReady: SubscriptionRef.updateEffect(state, (now) =>
        now.answering
          ? Effect.succeed({ ...now, connectIsReady: true })
          : Effect.fail(new LauncherUnreachable()),
      ),
    }),
});
