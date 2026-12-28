import { server } from '@kestack/rpc-toolkit/rpc/websocket/durable-object';
import type { Layer } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';

import type {
  EveryCallLabelled,
  Guard,
  RpcHandlers,
} from '../../../contract/index.js';
import { guardSockets, Opening } from '../shared/index.js';

/**
 * Answers `group` over the WebSockets of the Durable Object it runs in, to the
 * callers `guard` lists, and returns the callbacks that object returns.
 *
 * Every call is checked as over HTTP: by the cookie and the website the socket
 * was opened with, or by the call's own token. Who that is gets asked again
 * after five minutes and when the object wakes. A socket whose person signed
 * out, or changed, is closed with `SIGN_IN_CHANGED`, and the client reopens it.
 */
export const serve = <Rpcs extends Rpc.Any, E>(
  guard: Guard,
  group: RpcGroup.RpcGroup<Rpcs> & EveryCallLabelled<Rpcs>,
  handlers: Layer.Layer<RpcHandlers<Rpcs>, E>,
) => {
  const guarded = guardSockets<Rpcs, E, never>(guard, group, handlers);
  return server(group as RpcGroup.RpcGroup<Rpcs>, guarded.handlers, {
    connection: { ...guarded.connection, schema: Opening },
  });
};
