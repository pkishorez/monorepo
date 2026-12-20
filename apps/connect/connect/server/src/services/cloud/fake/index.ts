import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Fake } from '@kestack/kabuki/fake';
import { Cloud, CloudRefused, CloudUnreachable } from '../contract/index.ts';

const Computer = Schema.Struct({
  name: Schema.String,
  status: Schema.Union([
    Schema.Struct({ _tag: Schema.Literal('Online'), address: Schema.String }),
    Schema.Struct({ _tag: Schema.Literal('Offline'), why: Schema.String }),
  ]),
});

const State = Schema.Struct({
  answering: Schema.Boolean,
  version: Schema.String,
  stopped: Schema.Boolean,
  held: Schema.Boolean,
  computer: Schema.NullOr(Computer),
});

type State = typeof State.Type;

const change = (description: string, to: Partial<State>) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const STOPPED =
  'This computer was stopped. Run npx @kestack/connect on it to start it again.';

export const cloud = Fake.make({
  name: 'cloud',
  state: State,
  initial: {
    answering: true,
    version: '1.0',
    stopped: false,
    held: false,
    computer: null,
  },
  controls: {
    StopAnswering: change('Stops answering, as a Cloud that is down.', {
      answering: false,
    }),
    AnswerAgain: change('Answers again.', { answering: true }),
    ReleaseMajor: change('Releases a Cloud this Connect is too old for.', {
      version: '2.0',
    }),
    StopComputer: change('Stops this Computer, as its User would.', {
      stopped: true,
    }),
    HoldAnswers: change('Keeps every answer back, until it lets them go.', {
      held: true,
    }),
    LetAnswersGo: change(
      'Gives the answers held back, and answers at once again.',
      {
        held: false,
      },
    ),
  },
  layer: (state) => {
    const letGo = Fake.until(state, ({ held }) => !held);
    const reached = Effect.flatMap(letGo, (now) =>
      now.answering
        ? Effect.succeed(now)
        : Effect.fail(
            new CloudUnreachable({
              message: 'Could not reach Connect: it is down',
            }),
          ),
    );
    return Layer.succeed(Cloud)({
      about: Effect.map(reached, ({ version }) =>
        checkAbout('1.0')({
          name: 'Cloud',
          version,
          description: 'A fake one, in this process',
        }),
      ),
      updateComputer: ({ name, status }) =>
        Effect.gen(function* () {
          if ((yield* reached).stopped)
            return yield* new CloudRefused({ message: STOPPED });
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            computer: { name, status },
          }));
        }),
    });
  },
});
