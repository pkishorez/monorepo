import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Network } from '@kestack/cli-platform/fake';
import { Fake } from '@kestack/kabuki/fake';
import {
  Cloud,
  CloudUnreachable,
  LauncherTooOld,
  SignInRefused,
} from '../contract/index.ts';

const CheckIn = Schema.Struct({
  computerId: Schema.String,
  launcherVersion: Schema.String,
  problem: Schema.NullOr(Schema.String),
});

const State = Schema.Struct({
  connect: Schema.String,
  needsLauncher: Schema.String,
  broke: Schema.Boolean,
  computers: Schema.Array(CheckIn),
  stopped: Schema.Array(Schema.String),
});

const simple = (
  description: string,
  change: (now: typeof State.Type) => Partial<typeof State.Type>,
) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...change(now) })),
  );

export const cloud = Fake.make({
  name: 'cloud',
  state: State,
  initial: {
    connect: '1.4.0',
    needsLauncher: '1.0',
    broke: false,
    computers: [],
    stopped: [],
  },
  controls: {
    ChooseConnect: Fake.control(
      State,
      Schema.Struct({ version: Schema.String }).annotate({
        description: 'Chooses another version of Connect, as its User would.',
      }),
      ({ version }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, connect: version })),
    ),
    NeedNewerLauncher: simple(
      'Makes the Connect chosen need a newer Launcher than this one.',
      () => ({ needsLauncher: '1.1' }),
    ),
    ReleaseMajor: simple(
      'Releases a Cloud this Launcher is too old to talk to.',
      () => ({ broke: true }),
    ),
    StopComputers: simple(
      'Stops every Computer it knows, as its User would.',
      (now) => ({
        stopped: [
          ...now.stopped,
          ...now.computers.map(({ computerId }) => computerId),
        ],
      }),
    ),
  },
  layer: (state) =>
    Layer.effect(Cloud)(
      Effect.gen(function* () {
        const { online } = yield* Network;
        const accounts = yield* Accounts;
        const reached = Effect.gen(function* () {
          if (yield* online) return yield* SubscriptionRef.get(state);
          return yield* new CloudUnreachable({
            message: 'Could not reach Connect: there is no internet',
          });
        });
        const signedIn = Effect.gen(function* () {
          const now = yield* reached;
          const { _tag } = yield* Effect.orDie(accounts.check);
          return _tag === 'SignedIn' ? now : yield* new SignInRefused();
        });
        return {
          check: Effect.flatMap(reached, ({ broke }) =>
            broke
              ? Effect.fail(
                  new LauncherTooOld({
                    message:
                      'Launcher must be updated: Launcher was built with Cloud 1.0, and Cloud is 2.0',
                  }),
                )
              : Effect.succeed('Launcher is compatible with Cloud 1.0'),
          ),
          checkIn: (said) =>
            Effect.gen(function* () {
              const { connect, needsLauncher, stopped } = yield* signedIn;
              if (stopped.includes(said.computerId)) {
                yield* SubscriptionRef.update(state, (now) => ({
                  ...now,
                  stopped: now.stopped.filter((id) => id !== said.computerId),
                }));
                return {
                  _tag: 'Stop',
                  why: 'This computer was stopped. Run npx @kestack/connect on it to start it again.',
                } as const;
              }
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                computers: [
                  ...now.computers.filter(
                    ({ computerId }) => computerId !== said.computerId,
                  ),
                  said,
                ],
              }));
              return {
                _tag: 'Run',
                launcher: needsLauncher,
                connect: {
                  version: connect,
                  url: `https://connect.test/${connect}/connect-server.mjs`,
                  sha256: connect.replaceAll('.', '').padEnd(64, '0'),
                },
              } as const;
            }),
        };
      }),
    ),
});
