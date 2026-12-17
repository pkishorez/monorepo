import { Effect, Layer, Stream } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';

import {
  MONOVERSE_RPC_PATH,
  ShotsError,
  ShotsRpc,
} from '../app/monoverse/server/index.js';

const protocolAt = (devtools: string) =>
  RpcClient.layerProtocolHttp({
    url: devtools,
    transformClient: HttpClient.mapRequest(
      HttpClientRequest.appendUrl(MONOVERSE_RPC_PATH),
    ),
  }).pipe(
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provide(FetchHttpClient.layer),
  );

const makeClient = RpcClient.make(ShotsRpc);

type SaveShots = Effect.Success<typeof makeClient>['SaveShots'];

export const saveShots = (
  devtools: string,
  wanted: Parameters<SaveShots>[0],
): Stream.Stream<Stream.Success<ReturnType<SaveShots>>, ShotsError> =>
  Stream.unwrap(
    Effect.map(makeClient, (client) => client.SaveShots(wanted)),
  ).pipe(
    Stream.catchTag('RpcClientError', () =>
      Stream.fail(
        new ShotsError({
          message: `No DevTools Server answers at ${devtools}. Start it with: devtools`,
        }),
      ),
    ),
    Stream.provide(protocolAt(devtools)),
  );
