import type { HttpApiMiddleware } from 'effect/http-api';
import type { RpcMiddleware } from 'effect/rpc';

import type { httpMiddleware, publicHttp } from './http-api.js';
import type { publicRpc, rpcMiddleware } from './rpc.js';

type Instance<C> = C extends { new (_: never): infer I } ? I : never;

export type RpcId = Instance<(typeof rpcMiddleware)['middleware']>;
export type PublicRpcId = Instance<(typeof publicRpc)['middleware']>;
export type HttpId = Instance<(typeof httpMiddleware)['middleware']>;
export type PublicHttpId = Instance<(typeof publicHttp)['middleware']>;

export type Signing =
  | RpcMiddleware.ForClient<RpcId>
  | HttpApiMiddleware.ForClient<HttpId>;
