import { Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';

import { MONOVERSE_RPC_PATH, MonoverseRpc } from './rpc/contract/index.js';
import { GitRpcLive } from './rpc/git/real/index.js';
import { ProjectRpcLive } from './rpc/project/real/index.js';
import { projectsRpcLayer } from './rpc/projects/real/index.js';
import { SHOT_PATH } from './rpc/shots/contract/index.js';
import { ShotsRpcLive, shotRoute } from './rpc/shots/real/index.js';
import { gitLayer } from './services/git/real/index.js';
import { sqliteProjectStoreLayer } from './services/project-store/real/index.js';
import { shotsLayer } from './services/shots/real/index.js';
import { snapshotsLayer } from './services/snapshots/real/index.js';

export { MONOVERSE_RPC_PATH } from './rpc/contract/index.js';
export { ShotsError, ShotsRpc, sizes } from './rpc/shots/contract/index.js';

export const monoverseServer = (options: {
  readonly db: string;
  readonly devtools: string;
  readonly home?: string | undefined;
}) =>
  Layer.mergeAll(
    RpcServer.layerHttp({
      group: MonoverseRpc,
      path: MONOVERSE_RPC_PATH,
      protocol: 'http',
    }).pipe(
      Layer.provide(
        Layer.mergeAll(
          projectsRpcLayer(options.home),
          ProjectRpcLive,
          GitRpcLive,
          ShotsRpcLive,
        ),
      ),
    ),
    shotRoute,
  ).pipe(
    Layer.provide(
      Layer.mergeAll(
        sqliteProjectStoreLayer({ path: options.db }),
        shotsLayer({ devtools: options.devtools }),
        snapshotsLayer.pipe(Layer.provideMerge(gitLayer)),
      ),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
  );

export const monoverseEndpoints: Readonly<Record<string, string>> = {
  [MONOVERSE_RPC_PATH]:
    'Monoverse RPC: the Project registry, folders under home, and a Project at a branch: its Workspace, a Package with its file import graph, files, branches, changes, and the pictures of a Kabuki app’s Stories',
  [SHOT_PATH]: 'One saved picture of a Story, as a PNG',
};
