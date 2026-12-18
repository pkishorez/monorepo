import { Effect, Layer } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  DevtoolsRpc,
  ProjectRefused,
  RPC_PATH,
} from '../../../../server/rpc/contract/index.js';
import { Projects } from '../contract/index.js';

const unreachable = () =>
  new ProjectRefused({ message: 'The DevTools Server does not answer.' });

export const projectsLayer = (origin: string) =>
  Layer.effect(Projects)(
    Effect.gen(function* () {
      const client = yield* RpcClient.make(DevtoolsRpc);
      const answer = <A, E>(
        call: Effect.Effect<A, E | { _tag: 'RpcClientError' }>,
      ) =>
        call.pipe(
          Effect.catchIf(
            (error): error is { _tag: 'RpcClientError' } =>
              typeof error === 'object' &&
              error !== null &&
              '_tag' in error &&
              error._tag === 'RpcClientError',
            () => Effect.fail(unreachable()),
          ),
        );
      return Projects.of({
        recent: client.Recent().pipe(Effect.orElseSucceed(() => [])),
        open: (path) => answer(client.Open({ path })),
        worktrees: (path) => answer(client.Worktrees({ path })),
        branches: (path) => answer(client.Branches({ path })),
        addWorktree: (path, branch) =>
          answer(client.AddWorktree({ path, branch })),
        removeWorktree: (path, worktree) =>
          answer(client.RemoveWorktree({ path, worktree })),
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
