import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Fake } from '@kestack/kabuki/fake';
import { Launcher, LauncherUnreachable } from '../contract/index.ts';

const State = Schema.Struct({
  answering: Schema.Boolean,
  version: Schema.String,
  checks: Schema.Finite,
  held: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const launcher = Fake.make({
  name: 'launcher',
  state: State,
  initial: { answering: true, version: '1.0', checks: 0, held: false },
  controls: {
    StopAnswering: change(
      { answering: false },
      'Stops answering, as a Launcher that is down.',
    ),
    AnswerAgain: change({ answering: true }, 'Answers again.'),
    ReleaseMajor: change(
      { version: '2.0' },
      'Releases a Launcher this Connect is too old for.',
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
  layer: (state) => {
    const letGo = Fake.until(state, ({ held }) => !held);
    return Layer.succeed(Launcher)({
      about: Effect.flatMap(letGo, ({ answering, version }) =>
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
      checkWithCloud: Effect.andThen(
        letGo,
        SubscriptionRef.updateEffect(state, (now) =>
          now.answering
            ? Effect.succeed({ ...now, checks: now.checks + 1 })
            : Effect.fail(new LauncherUnreachable()),
        ),
      ),
    });
  },
});
