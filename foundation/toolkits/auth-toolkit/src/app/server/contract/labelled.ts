import type { HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import type { Rpc } from 'effect/rpc';

import type {
  HttpId,
  PublicHttpId,
  PublicRpcId,
  RpcId,
} from '../../guard/index.js';

interface NeedsLabel<Name> {
  readonly 'needs a label': Name;
}

type OrNothing<Names> = [Names] extends [never] ? unknown : NeedsLabel<Names>;

type UnlabelledRpc<R> = R extends Rpc.Any
  ? [Extract<Rpc.Middleware<R>, RpcId | PublicRpcId>] extends [never]
    ? R['_tag']
    : never
  : never;

type UnlabelledEndpoint<E> = E extends HttpApiEndpoint.Constraint
  ? [Extract<HttpApiEndpoint.Middleware<E>, HttpId | PublicHttpId>] extends [
      never,
    ]
    ? E['identifier']
    : never
  : never;

/** Holds for calls that all say who may make them; else it names those that do not. */
export type EveryCallLabelled<Rpcs> = OrNothing<UnlabelledRpc<Rpcs>>;

/** Holds for groups whose endpoints all say who may call them; else it names those that do not. */
export type EveryEndpointLabelled<Groups> = OrNothing<
  UnlabelledEndpoint<HttpApiGroup.Endpoints<Groups>>
>;

/** What a server gives for `Rpcs`: their handlers, their policies, and any middleware but the Guard's own. */
export type RpcHandlers<Rpcs extends Rpc.Any> =
  | Rpc.ToHandler<Rpcs>
  | Exclude<Rpc.Middleware<Rpcs>, RpcId | PublicRpcId>
  | Rpc.ServicesServer<Rpcs>;
