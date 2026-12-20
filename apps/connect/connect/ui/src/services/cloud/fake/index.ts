import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Cloud, CloudUnreachable } from '../contract/index.ts';

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Schema.Union([
    Schema.TaggedStruct('Online', {
      address: Schema.String,
      key: Schema.String,
    }),
    Schema.TaggedStruct('Offline', { why: Schema.String }),
  ]),
});

const State = Schema.Struct({
  answering: Schema.Boolean,
  held: Schema.Boolean,
  computers: Schema.Array(Computer),
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const cloud = Fake.make({
  name: 'cloud',
  state: State,
  initial: {
    answering: true,
    held: false,
    computers: [
      {
        computerId: 'ada-macbook',
        name: 'Ada-MacBook',
        status: { _tag: 'Online', address: 'http://fake', key: 'fake' },
      },
      {
        computerId: 'grace-mini',
        name: 'Grace-Mini',
        status: { _tag: 'Offline', why: 'It was stopped' },
      },
    ],
  },
  controls: {
    StopAnswering: change(
      { answering: false },
      'Stops answering, as a Cloud that is down.',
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
    ForgetComputers: change(
      { computers: [] },
      'Knows no Computer, as for a User who never ran Connect.',
    ),
  },
  layer: (state) =>
    Layer.succeed(Cloud)({
      computers: Effect.flatMap(
        Fake.until(state, ({ held }) => !held),
        ({ answering, computers }) =>
          answering
            ? Effect.succeed(computers)
            : Effect.fail(new CloudUnreachable({ message: 'Cloud is down' })),
      ),
    }),
});
