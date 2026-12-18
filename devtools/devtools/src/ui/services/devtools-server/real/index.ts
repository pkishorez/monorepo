import { Effect, Layer, Stream } from 'effect';
import { dialSessions, remote } from '@kestack/devtools-kabuki/devtools';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  DevtoolsRpc,
  RPC_PATH,
  isHiddenTab,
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
      const sessions = yield* dialSessions(origin);
      return DevtoolsServer.of({
        openTabs: sessions.watch().pipe(
          Stream.map((tabs) => tabs.filter(({ name }) => !isHiddenTab(name))),
          Stream.mapError(unreachable),
        ),
        session: (name) => remote(origin, name),
        fakeApps: client.WatchFakeApps().pipe(
          Stream.map(({ running, recent }) => ({
            running: running.map(onThisOrigin),
            recent,
          })),
          Stream.mapError(unreachable),
        ),
        startFakeApp: (folder, how) =>
          client
            .StartFakeApp({ folder, ...how })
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
        forgetFakeApp: (folder) =>
          client
            .ForgetRecentFakeApp({ folder })
            .pipe(Effect.mapError(unreachable)),
        shots: (id) =>
          client.WatchShots({ id }).pipe(Stream.mapError(unreachable)),
        beginShots: (id, asked) =>
          client
            .BeginShots({ id, ...asked })
            .pipe(
              Effect.catchTag('RpcClientError', () =>
                Effect.fail(unreachable()),
              ),
            ),
        endShots: (id) =>
          client
            .EndShots({ id })
            .pipe(
              Effect.catchTag('RpcClientError', () =>
                Effect.fail(unreachable()),
              ),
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
