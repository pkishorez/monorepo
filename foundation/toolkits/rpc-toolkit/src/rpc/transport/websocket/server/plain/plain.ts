import { Effect, Layer } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import {
  RpcSerialization,
  RpcServer,
  type Rpc,
  type RpcGroup,
} from 'effect/rpc';
import { keyOffered } from '../../key/index.ts';
import { sameKey } from '../../../../../same-key/index.ts';

/**
 * `group` answered over WebSockets speaking JSON, at `path` of the current
 * `HttpRouter`, as `client` asks.
 *
 * With `key`, a socket opens only for a client that offers the same `key`;
 * any other is refused with a 401 before it opens. Unlike `server`, it holds
 * its sockets itself, so it runs anywhere an `HttpRouter` does, Node included.
 */
export const route = <Rpcs extends Rpc.Any, E, R>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    E,
    R
  >,
  options: {
    readonly path: HttpRouter.PathInput;
    readonly key?: string | undefined;
  },
): Layer.Layer<never, E, R | HttpRouter.HttpRouter> => {
  const { path, key } = options;
  const protocol = Layer.effect(RpcServer.Protocol)(
    Effect.gen(function* () {
      const { httpEffect, protocol } =
        yield* RpcServer.makeProtocolWithHttpEffectWebsocket;
      const router = yield* HttpRouter.HttpRouter;
      yield* router.add(
        'GET',
        path,
        Effect.gen(function* () {
          const { headers } = yield* HttpServerRequest.HttpServerRequest;
          const offered = keyOffered(headers['sec-websocket-protocol']);
          if (key !== undefined && (offered === null || !sameKey(offered, key)))
            return HttpServerResponse.empty({ status: 401 });
          return yield* httpEffect;
        }),
      );
      return protocol;
    }),
  );
  return RpcServer.layer(group).pipe(
    Layer.provide(protocol),
    Layer.provide(handlers),
    Layer.provide(RpcSerialization.layerJson),
  );
};
