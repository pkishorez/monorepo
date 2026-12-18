import { Effect, Layer, Stream } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  DevtoolsRpc,
  RPC_PATH,
  type FakeApp,
} from '../../../../server/rpc/contract/index.js';
import { DevtoolsServer, ServerUnreachable } from '../contract/index.js';

const unreachable = () =>
  new ServerUnreachable({
    message: 'DevTools isn’t running. Start it again with: devtools',
  });

const onThisOrigin = (app: FakeApp): FakeApp => ({
  ...app,
  url: new URL(app.url).pathname,
});

export const devtoolsServerLayer = (origin: string) =>
  Layer.effect(DevtoolsServer)(
    Effect.gen(function* () {
      const client = yield* RpcClient.make(DevtoolsRpc);
      return DevtoolsServer.of({
        fakeApps: client.WatchFakeApps().pipe(
          Stream.map((apps) => apps.map(onThisOrigin)),
          Stream.mapError(unreachable),
        ),
        startFakeApp: (folder) =>
          client
            .StartFakeApp({ folder })
            .pipe(
              Stream.catchTag('RpcClientError', () =>
                Stream.fail(unreachable()),
              ),
            ),
        stopFakeApp: (folder) =>
          client.StopFakeApp({ folder }).pipe(
            Effect.catchTag('RpcClientError', () => Effect.fail(unreachable())),
            Effect.asVoid,
          ),
      });
    }),
  ).pipe(
    Layer.provide(
      RpcClient.layerProtocolHttp({
        url: origin,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.appendUrl(RPC_PATH),
        ),
      }),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provide(FetchHttpClient.layer),
  );
