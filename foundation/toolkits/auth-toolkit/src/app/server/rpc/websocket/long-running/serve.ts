import { server } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import type { Layer } from 'effect';
import type { HttpRouter } from 'effect/http';
import type { Rpc, RpcGroup } from 'effect/rpc';

import type {
  EveryCallLabelled,
  Guard,
  RpcHandlers,
} from '../../../contract/index.js';
import { guardSockets } from '../shared/index.js';

/**
 * Answers `group` over WebSockets at `path` of the current `HttpRouter`, in a
 * program that keeps running, to the callers `guard` lists.
 *
 * Every call is checked as over HTTP: by the cookie and the website the socket
 * was opened with, or by the call's own token. Who that is gets asked again
 * after five minutes. A socket whose person signed out, or changed, is closed
 * with `SIGN_IN_CHANGED`, and the client reopens it.
 */
export const serve = <Rpcs extends Rpc.Any, E, R>(
  guard: Guard,
  group: RpcGroup.RpcGroup<Rpcs> & EveryCallLabelled<Rpcs>,
  handlers: Layer.Layer<RpcHandlers<Rpcs>, E, R>,
  { path }: { readonly path: HttpRouter.PathInput },
): Layer.Layer<never, E, R | HttpRouter.HttpRouter> => {
  const guarded = guardSockets<Rpcs, E, R>(guard, group, handlers);
  return server(group as RpcGroup.RpcGroup<Rpcs>, guarded.handlers, {
    path,
    connection: guarded.connection,
  });
};
