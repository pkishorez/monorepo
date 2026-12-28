import { Effect, Layer } from 'effect';
import type { HttpServerRequest } from 'effect/http';
import type { Rpc, RpcGroup } from 'effect/rpc';

import { rpcMiddleware } from '../../../../guard/index.js';
import type { Guard, RpcHandlers } from '../../../contract/index.js';
import {
  admit,
  checkPolicies,
  checkRpcLabels,
  labelOf,
  publicRpcLayer,
  requestOf,
} from '../../../guard-layer/index.js';
import { CurrentOpening, openingOf, openSockets } from './connection.js';

export const guardSockets = <Rpcs extends Rpc.Any, E, R>(
  guard: Guard,
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<RpcHandlers<Rpcs>, E, R>,
) => {
  checkRpcLabels(guard, group as never);
  const sockets = openSockets(guard);

  const guardLayer = rpcMiddleware.layer<never, never>(
    ({ headers, rpc, value }) =>
      Effect.gen(function* () {
        const opening = yield* CurrentOpening;
        const label = labelOf(value);
        const attributes = {
          'rpc.method': rpc._tag,
          'auth.label': label.kind,
        };
        const request = requestOf(headers, opening);
        const resolved = yield* sockets.identify(opening, request, attributes);
        const principal = yield* admit(guard, resolved, request, label).pipe(
          Effect.tapError(({ _tag }) =>
            _tag === 'Forbidden' ? Effect.void : sockets.refuse(opening),
          ),
        );
        yield* checkPolicies(principal, attributes);
        return principal;
      }),
  );

  return {
    handlers: Layer.mergeAll(
      handlers,
      guardLayer,
      publicRpcLayer,
    ) as Layer.Layer<
      Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
      E,
      R
    >,
    connection: {
      tag: CurrentOpening,
      initial: (request: HttpServerRequest.HttpServerRequest) =>
        Effect.succeed(openingOf(request)),
      keep: sockets.keep,
    },
  };
};
