import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  WORKBENCH_RPC_PATH,
  WorkbenchRpcs,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { WorkbenchRefused, WorkbenchServer } from '../contract/index.js';

const refused = (error: { readonly _tag: string; readonly message: string }) =>
  new WorkbenchRefused({
    message:
      error._tag === 'RpcClientError'
        ? 'DevTools isn’t running. Start it again with: devtools'
        : error.message,
  });

export const workbenchServerLayer = (origin: string) =>
  Layer.effect(WorkbenchServer)(
    Effect.map(RpcClient.make(WorkbenchRpcs), (client) =>
      WorkbenchServer.of({
        projects: client.projects().pipe(Effect.mapError(refused)),
        addProject: (folder) =>
          client.addProject({ folder }).pipe(Effect.mapError(refused)),
        removeProject: (id) =>
          client.removeProject({ id }).pipe(Effect.mapError(refused)),
        apps: (asked) => client.apps(asked).pipe(Effect.mapError(refused)),
        folders: (path) =>
          client.folders({ path }).pipe(Effect.mapError(refused)),
        instances: client.instances().pipe(Effect.mapError(refused)),
        start: (asked) => client.start(asked).pipe(Effect.mapError(refused)),
        stop: (asked) => client.stop(asked).pipe(Effect.mapError(refused)),
        deleteInstance: (asked) =>
          client.deleteInstance(asked).pipe(Effect.mapError(refused)),
        log: (asked) => client.log(asked).pipe(Effect.mapError(refused)),
        browsers: client.browsers().pipe(Effect.mapError(refused)),
        openBrowser: (asked) =>
          client.openBrowser(asked).pipe(Effect.mapError(refused)),
        closeBrowser: (id) =>
          client.closeBrowser({ id }).pipe(Effect.mapError(refused)),
        actInBrowser: (asked) =>
          client.actInBrowser(asked).pipe(Effect.mapError(refused)),
        scenarios: (at) => client.scenarios(at).pipe(Effect.mapError(refused)),
        scenarioRuns: client.scenarioRuns().pipe(Effect.mapError(refused)),
        playScenarios: (asked) =>
          client.playScenarios(asked).pipe(Effect.mapError(refused)),
        stopScenarios: client.stopScenarios().pipe(Effect.mapError(refused)),
        keepSecrets: (asked) =>
          client.keepSecrets(asked).pipe(Effect.mapError(refused)),
      }),
    ),
  ).pipe(
    Layer.provide(
      RpcClient.layerProtocolHttp({ url: `${origin}${WORKBENCH_RPC_PATH}` }),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provide(FetchHttpClient.layer),
  );
