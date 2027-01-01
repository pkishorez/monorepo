import { Effect, Layer, Semaphore } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { signedElsewhere } from '@kestack/auth-toolkit/client';
import {
  CloudServerForConnectUi,
  PATH,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Refused } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { CloudUi } from '../../cloud-ui/contract/index.ts';
import { Cloud, CloudRefused, CloudUnreachable } from '../contract/index.ts';

const PATIENCE = '15 seconds';

type Unreached =
  | { readonly _tag: 'Unauthenticated' }
  | { readonly _tag: 'AccountChanged' }
  | { readonly _tag: 'Forbidden'; readonly reason: string }
  | { readonly _tag: 'Unavailable' }
  | RpcClientError.RpcClientError;

const whyUnreached = (error: Unreached) => {
  switch (error._tag) {
    case 'Unauthenticated':
      return 'You are signed out';
    case 'AccountChanged':
      return 'You signed in as someone else';
    case 'Forbidden':
      return error.reason;
    case 'Unavailable':
      return 'Cloud could not check the sign-in';
    case 'RpcClientError':
      return 'Cloud can’t be reached';
  }
};

const asked = <A, E>(call: Effect.Effect<A, E | Unreached>) =>
  call.pipe(
    Effect.catchIf(
      (error): error is Unreached =>
        typeof error === 'object' &&
        error !== null &&
        '_tag' in error &&
        [
          'Unauthenticated',
          'AccountChanged',
          'Forbidden',
          'Unavailable',
          'RpcClientError',
        ].includes(String(error._tag)),
      (error) =>
        Effect.fail(new CloudUnreachable({ message: whyUnreached(error) })),
    ),
    Effect.catchDefect(() =>
      Effect.fail(
        new CloudUnreachable({
          message: 'Cloud answered in a way this page can’t read',
        }),
      ),
    ),
    Effect.timeoutOrElse({
      duration: PATIENCE,
      orElse: () =>
        Effect.fail(
          new CloudUnreachable({
            message: `Cloud did not answer in ${PATIENCE}`,
          }),
        ),
    }),
  );

const answered = <A>(call: Effect.Effect<A, Refused | Unreached>) =>
  asked(
    call.pipe(
      Effect.catchTag('Refused', ({ why }) =>
        Effect.fail(new CloudRefused({ message: why })),
      ),
    ),
  );

const SENT_BY_THE_CLOUD_UI = 'https://cloud.invalid';

const sendThroughCloudUi = Effect.gen(function* () {
  const { cloud } = yield* CloudUi;
  const run = Effect.runPromiseWith(yield* Effect.context<never>());
  const send: typeof globalThis.fetch = async (_, init) => {
    const body = await new Response(init?.body ?? null).text();
    return new Response(await run(cloud.ask(body)));
  };
  return send;
});

export const cloudLayer = Layer.effect(Cloud)(
  Effect.gen(function* () {
    const cloud = yield* RpcClient.make(CloudServerForConnectUi);
    const send = yield* sendThroughCloudUi;
    const ask = <A>(call: Effect.Effect<A, Refused | Unreached>) =>
      answered(Effect.provideService(call, FetchHttpClient.Fetch, send));
    const inOrder = Semaphore.withPermits(yield* Semaphore.make(1), 1);
    return {
      computers: {
        get: Effect.map(
          ask(cloud['Computers.Get']()),
          ({ computers }) => computers,
        ),
        start: (computerId) =>
          inOrder(ask(cloud['Computers.Start']({ computerId }))),
        stop: (computerId) =>
          inOrder(ask(cloud['Computers.Stop']({ computerId }))),
        makePrimary: (computerId) =>
          inOrder(ask(cloud['Computers.MakePrimary']({ computerId }))),
        remove: (computerId) =>
          inOrder(ask(cloud['Computers.Remove']({ computerId }))),
      },
      apps: {
        get: ask(cloud['Apps.Get']()),
        add: (which) => inOrder(ask(cloud['Apps.Add'](which))),
        update: (appId) => inOrder(ask(cloud['Apps.Update']({ appId }))),
        remove: (which) => inOrder(ask(cloud['Apps.Remove'](which))),
      },
      localApps: {
        add: (app) => Effect.asVoid(inOrder(ask(cloud['LocalApps.Add'](app)))),
      },
      favourites: {
        get: Effect.map(
          ask(cloud['Favourites.Get']()),
          ({ favourites }) => favourites,
        ),
        save: (favourite) => inOrder(ask(cloud['Favourites.Save'](favourite))),
        move: (which, to) =>
          inOrder(ask(cloud['Favourites.Move']({ ...which, to }))),
        remove: (which) => inOrder(ask(cloud['Favourites.Remove'](which))),
      },
      release: {
        get: ask(cloud['Release.Get']()),
        update: inOrder(ask(cloud['Release.Update']())),
      },
    };
  }),
).pipe(
  Layer.provide([
    client(CloudServerForConnectUi, { url: `${SENT_BY_THE_CLOUD_UI}${PATH}` }),
    signedElsewhere,
  ]),
);
