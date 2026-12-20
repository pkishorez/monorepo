import { Layer } from 'effect';
import { RpcServer } from 'effect/rpc';

import { changesRpcLive } from './changes/index.js';
import { DevtoolsRpc, RPC_PATH } from './contract/index.js';
import { fakeAppsRpcLive } from './fake-apps/index.js';
import { projectsRpcLive } from './projects/index.js';
import { pullRequestsRpcLive } from './pull-requests/index.js';
import { reviewsRpcLive } from './reviews/index.js';
import { shotsRpcLive } from './shots/index.js';

export const rpcLive = RpcServer.layerHttp({
  group: DevtoolsRpc,
  path: RPC_PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(
    Layer.mergeAll(
      fakeAppsRpcLive,
      projectsRpcLive,
      shotsRpcLive,
      pullRequestsRpcLive,
      changesRpcLive,
      reviewsRpcLive,
    ),
  ),
);
