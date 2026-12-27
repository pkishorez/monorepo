import { Effect, Layer, Schema } from 'effect';
import { FetchHttpClient, HttpClient } from 'effect/http';
import {
  HttpApi,
  HttpApiClient,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
} from 'effect/http-api';
import { RpcClient } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import {
  CloudServerForCloudUi,
  PATH,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { PATH as PATH_FOR_CONNECT_UI } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud, CloudRefused, CloudUnreachable } from '../contract/index.ts';

const PATIENCE = '15 seconds';

const Calls = Schema.String.pipe(
  HttpApiSchema.asText({ contentType: 'application/ndjson' }),
);

const CallsForConnectUi = HttpApi.make('CallsForConnectUi').add(
  HttpApiGroup.make('cloud').add(
    HttpApiEndpoint.post('ask', PATH_FOR_CONNECT_UI, {
      payload: Calls,
      success: Calls,
    }).pipe(Authz.required),
  ),
);

const UNREACHED = 'Cloud can’t be reached';

const whyUnreached = (error: object) => {
  if (!('_tag' in error)) return UNREACHED;
  switch (error._tag) {
    case 'Unauthenticated':
      return 'You are signed out';
    case 'AccountChanged':
      return 'You signed in as someone else';
    case 'Forbidden':
      return 'reason' in error ? String(error.reason) : UNREACHED;
    case 'Unavailable':
      return 'Cloud could not check the sign-in';
    default:
      return UNREACHED;
  }
};

const asked = <A, E extends object>(call: Effect.Effect<A, E>) =>
  call.pipe(
    Effect.mapError(
      (error) => new CloudUnreachable({ message: whyUnreached(error) }),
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

export const cloudLayer = (url: string) =>
  Layer.effect(Cloud)(
    Effect.gen(function* () {
      const cloud = yield* RpcClient.make(CloudServerForCloudUi);
      const forConnectUi = yield* HttpApiClient.make(CallsForConnectUi, {
        baseUrl: url,
      });
      return {
        release: Effect.catchTag(cloud['Release.Get'](), 'Refused', ({ why }) =>
          Effect.succeed(new CloudRefused({ message: why })),
        ).pipe(
          asked,
          Effect.flatMap((answer) =>
            answer instanceof CloudRefused
              ? Effect.fail(answer)
              : Effect.succeed(answer),
          ),
        ),
        update: Effect.catchTag(
          cloud['Release.Update'](),
          'Refused',
          ({ why }) => Effect.succeed(new CloudRefused({ message: why })),
        ).pipe(
          asked,
          Effect.flatMap((answer) =>
            answer instanceof CloudRefused ? Effect.fail(answer) : Effect.void,
          ),
        ),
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
