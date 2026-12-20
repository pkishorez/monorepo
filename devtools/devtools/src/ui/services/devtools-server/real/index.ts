import { Effect, Layer, Stream } from 'effect';
import { dialSessions, remote } from '@kestack/devtools-kabuki/devtools';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import type { RpcClientError } from 'effect/rpc';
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

const reached = <A, E>(
  effect: Effect.Effect<A, E | RpcClientError.RpcClientError>,
) =>
  effect.pipe(
    Effect.catchTag('RpcClientError', () => Effect.fail(unreachable())),
  );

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
        listPullRequests: (filter, project) =>
          client
            .ListPullRequests(
              project === null ? { filter } : { filter, project },
            )
            .pipe(Effect.mapError(unreachable)),
        fetch: (project) => reached(client.Fetch({ project })),
        listUncommitted: (project) =>
          reached(client.ListUncommitted({ project })),
        listBranches: (project, remote) =>
          reached(client.ListBranches({ project, remote })),
        listCommits: (project, branch) =>
          reached(client.ListCommits({ project, branch })),
        listChangedFiles: (project, source) =>
          reached(client.ListChangedFiles({ project, source })),
        readDiff: (project, source, path) =>
          reached(client.ReadDiff({ project, source, path })),
        readFile: (project, source, path) =>
          reached(client.ReadFile({ project, source, path })),
        listReviewed: (project, source) =>
          reached(client.ListReviewed({ project, source })),
        setReviewed: (project, source, marks) =>
          reached(client.SetReviewed({ project, source, marks })),
        submitReview: (project, number, verdict, body) =>
          reached(client.SubmitReview({ project, number, verdict, body })),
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
