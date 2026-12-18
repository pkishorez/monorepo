import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Cloud, CloudUnreachable } from '../contract/index.ts';

const State = Schema.Struct({ answering: Schema.Boolean });

const answers = (answering: boolean) =>
  Fake.control(State, Schema.Struct({}), (_, state) =>
    SubscriptionRef.set(state, { answering }),
  );

export const cloud = Fake.make({
  name: 'cloud',
  state: State,
  initial: { answering: true },
  controls: { StopAnswering: answers(false), AnswerAgain: answers(true) },
  layer: (state) =>
    Layer.succeed(Cloud)({
      about: Effect.flatMap(SubscriptionRef.get(state), ({ answering }) =>
        answering
          ? Effect.succeed({
              name: 'Cloud',
              version: '0.0.0',
              description: 'A fake one, in this process',
            })
          : Effect.fail(new CloudUnreachable()),
      ),
    }),
});
