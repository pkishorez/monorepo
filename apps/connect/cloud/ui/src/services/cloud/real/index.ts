import { Effect, Layer, Semaphore } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import {
  CloudServerForCloudUi,
  PATH,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type { Refused } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { client } from '@kestack/rpc-toolkit/rpc/http';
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

const changed = (call: Effect.Effect<void, Refused | Unreached>) =>
  asked(
    call.pipe(
      Effect.catchTag('Refused', ({ why }) =>
        Effect.fail(new CloudRefused({ message: why })),
      ),
    ),
  );

export const cloudLayer = (url: string) =>
  Layer.effect(Cloud)(
    Effect.gen(function* () {
      const cloud = yield* RpcClient.make(CloudServerForCloudUi);
      const inOrder = Semaphore.withPermits(yield* Semaphore.make(1), 1);
      return {
        computers: asked(cloud.Computers()),
        releases: asked(cloud.Releases()),
        update: inOrder(asked(cloud.Update())),
        updateApp: (app) => inOrder(changed(cloud.UpdateApp({ app }))),
        addApp: ({ app, runOn }) =>
          inOrder(
            changed(
              Effect.gen(function* () {
                yield* cloud.AddApp({ app });
                if (runOn !== null)
                  yield* cloud.SetApp({
                    computerId: runOn,
                    app,
                    state: 'Running',
                  });
              }),
            ),
          ),
        removeApp: (app) => inOrder(asked(cloud.RemoveApp({ app }))),
        setApp: (which) => inOrder(changed(cloud.SetApp(which))),
        stopComputer: (computerId) =>
          inOrder(changed(cloud.StopComputer({ computerId }))),
        startComputer: (computerId) =>
          inOrder(changed(cloud.StartComputer({ computerId }))),
        removeComputer: (computerId) =>
          inOrder(changed(cloud.RemoveComputer({ computerId }))),
      };
    }),
  ).pipe(
    Layer.provide(client(CloudServerForCloudUi, { url: `${url}${PATH}` })),
  );
