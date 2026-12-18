import { Layer } from 'effect';
import { RpcServer } from 'effect/rpc';

import { DevtoolsRpc, RPC_PATH } from './contract/index.js';
import { kabukiRpcLive } from './kabuki/index.js';
import { projectsRpcLive } from './projects/index.js';

export const rpcLive = ({ recent }: { readonly recent: string }) =>
  RpcServer.layerHttp({
    group: DevtoolsRpc,
    path: RPC_PATH,
    protocol: 'http',
  }).pipe(
    Layer.provide(Layer.mergeAll(projectsRpcLive({ recent }), kabukiRpcLive)),
  );
