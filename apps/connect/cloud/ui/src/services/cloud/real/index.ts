import { Effect, Layer } from 'effect';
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
      return error.message;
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
    Effect.catchDefect((defect) =>
      Effect.fail(new CloudUnreachable({ message: `${defect}` })),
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
    Effect.map(RpcClient.make(CloudServerForCloudUi), (cloud) => ({
      computers: asked(cloud.Computers()),
      releases: asked(cloud.Releases()),
      update: asked(cloud.Update()),
      setApp: (which) => changed(cloud.SetApp(which)),
      stopComputer: (computerId) => changed(cloud.StopComputer({ computerId })),
      startComputer: (computerId) =>
        changed(cloud.StartComputer({ computerId })),
      removeComputer: (computerId) =>
        changed(cloud.RemoveComputer({ computerId })),
    })),
  ).pipe(
    Layer.provide(client(CloudServerForCloudUi, { url: `${url}${PATH}` })),
  );
