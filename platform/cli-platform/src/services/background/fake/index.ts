import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Downloads } from '../../downloads/contract/index.ts';
import { Background, BackgroundFailed } from '../contract/index.ts';
import { nodeFor } from '../shared/index.ts';

const COMPUTER = 'darwin-arm64';
const ANOTHER = 'another version of it';

const State = Schema.Struct({
  status: Schema.Literals(['off', 'running', 'stopped']),
  program: Schema.NullOr(Schema.String),
});

const named = (file: string, args: ReadonlyArray<string> = []) =>
  [file, ...args].join(' ');

export const background = Fake.make({
  name: 'background',
  state: State,
  initial: { status: 'off', program: null },
  controls: {
    RunAnotherVersion: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Has another version of the program running already.',
      }),
      (_, state) =>
        SubscriptionRef.set(state, { status: 'running', program: ANOTHER }),
    ),
    Stop: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Stops the program, which stays turned on.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.status === 'running'
            ? Effect.succeed({ ...now, status: 'stopped' as const })
            : Effect.fail('It is not running'),
        ),
    ),
    RestartComputer: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Restarts the computer and logs in: what is on runs.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) =>
          now.status === 'off' ? now : { ...now, status: 'running' as const },
        ),
    ),
  },
  layer: (state) =>
    Layer.effect(Background)(
      Effect.map(Downloads, (downloads) => ({
        turnOn: ({ file, args }) =>
          Effect.gen(function* () {
            const program = named(file, args);
            const before = yield* SubscriptionRef.get(state);
            if (before.status === 'running' && before.program === program)
              return 'already-running';
            yield* Effect.mapError(
              Effect.flatMap(
                Effect.fromNullishOr(nodeFor(COMPUTER)),
                downloads.getUnpacked,
              ),
              ({ message }) => new BackgroundFailed({ message }),
            );
            yield* SubscriptionRef.set(state, { status: 'running', program });
            return before.status === 'off' || before.program === program
              ? 'started'
              : 'updated';
          }),
        turnOff: SubscriptionRef.set(state, { status: 'off', program: null }),
        status: Effect.map(SubscriptionRef.get(state), ({ status }) => status),
      })),
    ),
});
