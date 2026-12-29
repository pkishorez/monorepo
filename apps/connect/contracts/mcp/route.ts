import { Effect, Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { sameKey } from '@kestack/rpc-toolkit/rpc/websocket';

const BEARER = 'Bearer ';

export const hasKey = (key: string) =>
  Effect.map(HttpServerRequest.HttpServerRequest, ({ headers }) => {
    const offered = headers['authorization'] ?? '';
    return (
      offered.startsWith(BEARER) && sameKey(offered.slice(BEARER.length), key)
    );
  });

const guard = (key: string) =>
  HttpRouter.middleware((answer) =>
    Effect.gen(function* () {
      return (yield* hasKey(key))
        ? yield* answer
        : HttpServerResponse.empty({ status: 401 });
    }).pipe(HttpMiddleware.withLoggerDisabled),
  ).layer;

export const mcpRoute = <E, R>(
  tools: Layer.Layer<never, E, R>,
  options: {
    readonly name: string;
    readonly version: string;
    readonly path: HttpRouter.PathInput;
    readonly key: string;
  },
): Layer.Layer<
  never,
  E,
  Exclude<R, McpServer.McpServer> | HttpRouter.HttpRouter
> =>
  Layer.fresh(
    McpServer.layerHttp({
      name: options.name,
      version: options.version,
      path: options.path,
      protocols: [McpProtocol.v2026_07_28],
      allowSubscriptions: false,
      registrations: tools,
    }).pipe(Layer.provide(guard(options.key))),
  ) as never;
