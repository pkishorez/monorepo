import { Effect, Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { sameKey } from '../same-key/index.ts';

const BEARER = 'Bearer ';

const guard = (key: string) =>
  HttpRouter.middleware((answer) =>
    Effect.gen(function* () {
      const { headers } = yield* HttpServerRequest.HttpServerRequest;
      const offered = headers['authorization'] ?? '';
      return offered.startsWith(BEARER) &&
        sameKey(offered.slice(BEARER.length), key)
        ? yield* answer
        : HttpServerResponse.empty({ status: 401 });
    }).pipe(HttpMiddleware.withLoggerDisabled),
  ).layer;

/**
 * The MCP tools `tools` registers, answered at `path` of the current
 * `HttpRouter` to whoever offers `key` as a Bearer token, as `askTools` and
 * `askTool` do; any other request gets a 401.
 *
 * It keeps no sessions: every request stands alone, and none is logged.
 */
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
