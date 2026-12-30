import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { HttpApiClient } from 'effect/http-api';
import { RpcClient } from 'effect/rpc';
import { fakeSignIn, fakeSigning } from '@kestack/auth-toolkit/fake';
import {
  CloudServerForCloudUi,
  PATH,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type { Release } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { CallsForConnectUi } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { CloudUi, CloudUiFailed } from '../contract/index.ts';

const State = Schema.Struct({
  ...Accounts.fields,
  isReady: Schema.Boolean,
  asked: Schema.NullOr(Schema.Literals(['Add', 'SignOut', 'SignOutAll'])),
});

type State = typeof State.Type;

const PATIENCE = '15 seconds';

const ASKS_AGAIN = '50 millis';

const UNREACHED = new CloudUiFailed({ message: 'Cloud can’t be reached' });

const reached = <A, E, R>(call: Effect.Effect<A, E, R>) =>
  call.pipe(
    Effect.mapError(() => UNREACHED),
    Effect.timeoutOrElse({
      duration: PATIENCE,
      orElse: () => Effect.fail(UNREACHED),
    }),
  );

const untilRelease = <E, R>(
  ask: Effect.Effect<typeof Release.Type, E, R>,
): Effect.Effect<{ readonly serverSha256: string }, E, R> =>
  Effect.flatMap(ask, ({ connect }) =>
    connect === null
      ? Effect.andThen(Effect.sleep(ASKS_AGAIN), untilRelease(ask))
      : Effect.succeed({ serverSha256: connect.serverSha256 }),
  );

export const cloudUi = ({
  cloud,
  email,
}: {
  readonly cloud: string;
  readonly email: string;
}) => {
  const signedIn = fakeSignIn(email, 'cloud-ui', 'connect');
  if (signedIn === null)
    throw new Error(`Nobody signs in here as ${email}: use @kestack.test`);
  const { id, name } = signedIn.user;
  const account = { id, email, name, image: null };

  const cloudLayer = Layer.mergeAll(
    client(CloudServerForCloudUi, { url: `${cloud}${PATH}` }),
    FetchHttpClient.layer,
    fakeSigning(signedIn),
  );

  return Fake.make({
    name: 'cloudUi',
    state: State,
    initial: {
      account,
      accounts: [account],
      switchingTo: null,
      problem: null,
      isReady: false,
      asked: null,
    },
    controls: {
      SignInAnother: Fake.control(
        State,
        Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
          description: 'Signs another account in, beside the one shown.',
        }),
        (who, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            asked: null,
            accounts: [...now.accounts, { id: who.email, ...who, image: null }],
          })),
      ),
      SayProblem: Fake.control(
        State,
        Schema.Struct({ problem: Schema.NullOr(Schema.String) }).annotate({
          description:
            'Says what went wrong with the accounts, or null for nothing.',
        }),
        ({ problem }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            problem,
            switchingTo: null,
          })),
      ),
    },
    layer: (state) => {
      const change = (to: Partial<State>) =>
        SubscriptionRef.update(state, (now) => ({ ...now, ...to }));
      return Layer.effect(CloudUi)(
        Effect.gen(function* () {
          const asked = yield* RpcClient.make(CloudServerForCloudUi);
          const calls = yield* HttpApiClient.make(CallsForConnectUi, {
            baseUrl: cloud,
          });
          return {
            release: {
              get: reached(untilRelease(asked['Release.Get']())),
              check: Effect.void,
            },
            ready: change({ isReady: true }),
            cloud: {
              ask: (body) => reached(calls.cloud.ask({ payload: body })),
            },
            accounts: {
              watch: SubscriptionRef.changes(state).pipe(
                Stream.map(({ account, accounts, switchingTo, problem }) => ({
                  account,
                  accounts,
                  switchingTo,
                  problem,
                })),
              ),
              add: change({ asked: 'Add' }),
              switchTo: (to) => change({ switchingTo: to }),
              signOut: change({ asked: 'SignOut' }),
              signOutAll: change({ asked: 'SignOutAll' }),
            },
          };
        }),
      ).pipe(Layer.provide(cloudLayer));
    },
  });
};
