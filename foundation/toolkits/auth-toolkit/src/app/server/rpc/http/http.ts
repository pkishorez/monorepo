import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Layer } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';

import type {
  EveryCallLabelled,
  Guard,
  RpcHandlers,
} from '../../contract/index.js';
import { fronted, type Answer } from '../../front/index.js';
import { checkRpcLabels, rpcGuardLayer } from '../../guard-layer/index.js';

/** The Services a server is built from afresh for each request. */
export interface ServeOptions<R> {
  readonly services: (request: Request) => Layer.Layer<R, unknown>;
}

/**
 * Answers `group` over HTTP to the callers `guard` lists, as rpc-toolkit's
 * `rpc/http` client asks.
 *
 * Every call needs a label, and every policy its `layer` among `handlers`. It
 * also answers the browser's CORS questions and, with `thirdParties`, the page
 * someone else's app starts from.
 */
export const serve = <Rpcs extends Rpc.Any, R = never>(
  guard: Guard,
  group: RpcGroup.RpcGroup<Rpcs> & EveryCallLabelled<Rpcs>,
  handlers: Layer.Layer<RpcHandlers<Rpcs>, unknown, R>,
  ...options: [R] extends [never]
    ? [options?: ServeOptions<never>]
    : [options: ServeOptions<R>]
): Answer => {
  checkRpcLabels(guard, group as never);
  const answer = server(
    group as RpcGroup.RpcGroup<Rpcs>,
    Layer.merge(handlers, rpcGuardLayer(guard)) as never,
    ...(options as []),
  );
  return fronted(guard, answer);
};
