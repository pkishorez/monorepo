import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectProcess } from '../contract/index.ts';

const State = Schema.Struct({
  running: Schema.NullOr(Schema.String),
  env: Schema.NullOr(Schema.Record(Schema.String, Schema.String)),
  starts: Schema.Finite,
  breaks: Schema.Boolean,
});

type State = typeof State.Type;

const CRASHED = 'Connect stopped by itself (1)\nit is broken on purpose';

const breaking = (breaks: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, breaks })),
  );

const stopped = (now: State): State => ({ ...now, running: null });

export const connectProcess = Fake.make({
  name: 'connectProcess',
  state: State,
  initial: { running: null, env: null, starts: 0, breaks: false },
  controls: {
    Crash: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Ends the Connect that is running.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.running === null
            ? Effect.fail('Connect is not running')
            : Effect.succeed(stopped(now)),
        ),
    ),
    BreakEveryStart: breaking(
      true,
      'Ends every Connect as soon as it starts, from now on.',
    ),
    StartWell: breaking(false, 'Lets every Connect start well again.'),
  },
  layer: (state) =>
    Layer.succeed(ConnectProcess)({
      start: ({ file, env }) =>
        Effect.as(
          Effect.acquireRelease(
            SubscriptionRef.update(state, (now) => ({
              ...now,
              starts: now.starts + 1,
              running: now.breaks ? null : file,
              env,
            })),
            () => SubscriptionRef.update(state, stopped),
          ),
          {
            ended: SubscriptionRef.changes(state).pipe(
              Stream.filter(({ running }) => running === null),
              Stream.take(1),
              Stream.runDrain,
              Effect.as(CRASHED),
            ),
          },
        ),
    }),
});
