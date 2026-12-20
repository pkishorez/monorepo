import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Network } from '@kestack/cli-platform/fake';
import { Fake } from '@kestack/kabuki/fake';
import {
  Cloud,
  CloudRefused,
  CloudUnreachable,
  LauncherTooOld,
  SignInRefused,
} from '../contract/index.ts';

const CheckIn = Schema.Struct({
  computerId: Schema.String,
  launcherVersion: Schema.String,
  problem: Schema.NullOr(Schema.String),
});

const Heard = Schema.Struct({ ...CheckIn.fields, signIn: Schema.String });

const Stop = Schema.Struct({
  computerId: Schema.String,
  signIn: Schema.String,
});

const State = Schema.Struct({
  connect: Schema.String,
  needsLauncher: Schema.String,
  broke: Schema.Boolean,
  refuses: Schema.Boolean,
  checksSignIns: Schema.Boolean,
  held: Schema.Boolean,
  computers: Schema.Array(Heard),
  stopped: Schema.Array(Stop),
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
    refuses: false,
    checksSignIns: true,
    held: false,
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
      'Stops every Computer it knows, as its User would: Cloud answers Stop to the sign-in each was running, until it signs out.',
      (now) => ({
        stopped: [
          ...now.stopped,
          ...now.computers.map(({ computerId, signIn }) => ({
            computerId,
            signIn,
          })),
        ],
      }),
    ),
    RefuseCheckIns: simple(
      'Refuses every check-in, as Cloud does one from a sign-in that is not a computer.',
      () => ({ refuses: true }),
    ),
    LoseSignInChecks: simple(
      'Cannot check any sign-in, as when the sign-in service is down.',
      () => ({ checksSignIns: false }),
    ),
    HoldAnswers: simple(
      'Keeps every answer back, until it lets them go.',
      () => ({ held: true }),
    ),
    LetAnswersGo: simple(
      'Gives the answers held back, and answers at once again.',
      () => ({ held: false }),
    ),
  },
  layer: (state) =>
    Layer.effect(Cloud)(
      Effect.gen(function* () {
        const { online } = yield* Network;
        const accounts = yield* Accounts;
        const signIns = yield* DeviceSignIn;
        yield* signIns.changes.pipe(
          Stream.filter((signIn) => signIn === null),
          Stream.runForEach(() =>
            SubscriptionRef.update(state, (now) => ({ ...now, stopped: [] })),
          ),
          Effect.forkScoped({ startImmediately: true }),
        );
        const cannotCheck = new CloudUnreachable({
          message: 'Could not reach Connect: it could not check the sign-in',
        });
        const reached = Effect.gen(function* () {
          const now = yield* Fake.until(state, ({ held }) => !held);
          if (yield* online) return now;
          return yield* new CloudUnreachable({
            message: 'Could not reach Connect: there is no internet',
          });
        });
        const signedIn = Effect.gen(function* () {
          const now = yield* reached;
          if (!now.checksSignIns) return yield* cannotCheck;
          const { _tag } = yield* Effect.mapError(
            accounts.check,
            () => cannotCheck,
          );
          if (_tag !== 'SignedIn') return yield* new SignInRefused();
          if (now.refuses)
            return yield* new CloudRefused({
              message: 'Only a computer that signed in may check in',
            });
          const signIn = yield* signIns.current;
          return { ...now, signIn: signIn?.id ?? '' };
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
              const { connect, needsLauncher, stopped, signIn } =
                yield* signedIn;
              const heard = { ...said, signIn };
              if (
                stopped.some(
                  (stop) =>
                    stop.computerId === heard.computerId &&
                    stop.signIn === heard.signIn,
                )
              )
                return {
                  _tag: 'Stop',
                  why: 'This computer was stopped. Run npx @kestack/connect on it to start it again.',
                } as const;
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                computers: [
                  ...now.computers.filter(
                    ({ computerId }) => computerId !== said.computerId,
                  ),
                  heard,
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
