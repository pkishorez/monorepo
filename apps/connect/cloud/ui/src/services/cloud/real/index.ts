import { Effect, Layer } from 'effect';
import { FetchHttpClient, HttpClient } from 'effect/http';
import { HttpApiClient } from 'effect/http-api';
import { RpcClient } from 'effect/rpc';
import {
  CloudServerForCloudUi,
  PATH,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { CallsForConnectUi } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud, CloudRefused, CloudUnreachable } from '../contract/index.ts';

const PATIENCE = '15 seconds';

const UNREACHED = 'Cloud can’t be reached';

const whyRefused = (error: object) => {
  if (!('_tag' in error)) return null;
  switch (error._tag) {
    case 'Unauthenticated':
      return 'You are signed out';
    case 'AccountChanged':
      return 'You signed in as someone else';
    case 'Forbidden':
      return 'reason' in error ? String(error.reason) : 'Cloud said no';
    case 'Unavailable':
      return 'Cloud could not check the sign-in';
    case 'Refused':
      return 'why' in error ? String(error.why) : 'Cloud said no';
    default:
      return null;
  }
};

const asked = <A, E extends object>(call: Effect.Effect<A, E>) =>
  call.pipe(
    Effect.mapError((error) => {
      const why = whyRefused(error);
      return why === null
        ? new CloudUnreachable({ message: UNREACHED })
        : new CloudRefused({ message: why });
    }),
    Effect.catchDefect(() =>
      Effect.fail(
        new CloudRefused({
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

export const cloudLayer = (url: string) =>
  Layer.effect(Cloud)(
    Effect.gen(function* () {
      const cloud = yield* RpcClient.make(CloudServerForCloudUi);
      const forConnectUi = yield* HttpApiClient.make(CallsForConnectUi, {
        baseUrl: url,
      });
      return {
        release: asked(cloud['Release.Get']()),
        update: asked(cloud['Release.Update']()),
        askForConnectUi: (body) =>
          asked(forConnectUi.cloud.ask({ payload: body })),
      };
    }),
  ).pipe(
    Layer.provide([
      client(CloudServerForCloudUi, { url: `${url}${PATH}` }),
      FetchHttpClient.layer,
      Layer.succeed(HttpClient.TracerPropagationEnabled)(false),
    ]),
  );
