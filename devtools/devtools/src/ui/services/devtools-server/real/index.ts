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
          Stream.map((known) => ({
            ...known,
            running: known.running.map(onThisOrigin),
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
        addFakeApp: (folder) =>
          client
            .AddFakeApp({ folder })
            .pipe(
              Effect.catchTag('RpcClientError', () =>
                Effect.fail(unreachable()),
              ),
            ),
        removeFakeApp: (id) =>
          client.RemoveFakeApp({ id }).pipe(Effect.mapError(unreachable)),
        listFolders: (path) =>
          client
            .ListFolders({ path })
            .pipe(
              Effect.catchTag('RpcClientError', () =>
                Effect.fail(unreachable()),
              ),
            ),
        addProject: (folder) =>
          client
            .AddProject({ folder })
            .pipe(
              Effect.catchTag('RpcClientError', () =>
                Effect.fail(unreachable()),
              ),
            ),
        removeProject: (id) =>
          client.RemoveProject({ id }).pipe(Effect.mapError(unreachable)),
        listWorktrees: (folder) =>
          client
            .ListWorktrees({ folder })
            .pipe(
              Effect.catchTag('RpcClientError', () =>
                Effect.fail(unreachable()),
              ),
            ),
        listPackages: (folder) =>
          client
            .ListPackages({ folder })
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
