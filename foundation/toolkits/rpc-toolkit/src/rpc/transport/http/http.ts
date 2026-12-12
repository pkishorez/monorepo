import { Effect, Layer } from 'effect';
import {
  FetchHttpClient,
  Headers,
  HttpClient,
  HttpClientRequest,
  HttpEffect,
  type HttpServerRequest,
  type HttpServerResponse,
} from 'effect/http';
import {
  type Rpc,
  RpcClient,
  type RpcGroup,
  RpcSerialization,
  RpcServer,
} from 'effect/rpc';
import type { Scope } from 'effect/Scope';
import { withExitObservers } from '../on-exit/index.ts';

/**
 * The `RpcClient.Protocol` for `group` over HTTP, with `fetch` underneath.
 *
 * Each batch of calls is one POST to `url`, answered as NDJSON. Build the
 * client on top with `RpcClient.make(group)`. `credentials` is the `fetch`
 * option, and `headers` go on every request.
 */
export const client = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  options: {
    readonly url: string;
    readonly credentials?: RequestCredentials | undefined;
    readonly headers?: Headers.Input | undefined;
  },
): Layer.Layer<RpcClient.Protocol> => {
  const headers = options.headers;
  const protocol = RpcClient.layerProtocolHttp({
    url: options.url,
    ...(headers !== undefined && {
      transformClient: HttpClient.mapRequest(
        HttpClientRequest.setHeaders(Headers.fromInput(headers)),
      ),
    }),
  }).pipe(
    Layer.provide([
      options.credentials === undefined
        ? FetchHttpClient.layer
        : FetchHttpClient.layer.pipe(
            Layer.provide(
              Layer.succeed(FetchHttpClient.RequestInit, {
                credentials: options.credentials,
              }),
            ),
          ),
      RpcSerialization.layerNdjson,
    ]),
  );
  return withExitObservers(group)(protocol);
};

type App = Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  never,
  HttpServerRequest.HttpServerRequest | Scope
>;

interface ServerOptions<R> {
  readonly services?: (request: Request) => Layer.Layer<R, unknown>;
  readonly wrap?: (app: App) => App;
}

/**
 * Answers one request with `group` over HTTP, the way this door's `client`
 * calls it.
 *
 * `handlers` (the group's handlers and server middleware) and `services` are
 * built fresh for the request and live as long as its response. Anything but
 * a POST is a 405. Runs wherever there is `Request` and `Response`.
 */
export const server =
  <Rpcs extends Rpc.Any, R = never>(
    group: RpcGroup.RpcGroup<Rpcs>,
    handlers: Layer.Layer<
      Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
      unknown,
      R
    >,
    ...[options]: [R] extends [never]
      ? [options?: ServerOptions<never>]
      : [options: ServerOptions<R> & { readonly services: unknown }]
  ) =>
  (request: Request): Promise<Response> => {
    if (request.method !== 'POST') {
      return Promise.resolve(
        new Response('Method not allowed', {
          status: 405,
          headers: { Allow: 'POST' },
        }),
      );
    }

    const services = options?.services;
    const wrap = options?.wrap ?? ((app: App) => app);
    const dependencies = Layer.mergeAll(
      services === undefined
        ? (handlers as Layer.Layer<Rpc.ToHandler<Rpcs>, unknown>)
        : handlers.pipe(Layer.provide(services(request) as Layer.Layer<R>)),
      RpcSerialization.layerNdjson,
    );

    let dispose!: () => Promise<void>;
    const app = Effect.gen(function* () {
      const scope = yield* Effect.scope;
      yield* Effect.addFinalizer(() =>
        Effect.yieldNow.pipe(Effect.andThen(Effect.promise(() => dispose()))),
      );
      const context = yield* Layer.buildWithScope(
        Layer.fresh(dependencies),
        scope,
      ).pipe(Effect.orDie);
      const served = Effect.gen(function* () {
        const rpc = yield* RpcServer.toHttpEffect(group);
        return yield* wrap(rpc).pipe(Effect.interruptible);
      }).pipe(Effect.provide(context));
      return yield* served as Effect.Effect<
        HttpServerResponse.HttpServerResponse,
        never,
        never
      >;
    });
    const web = HttpEffect.toWebHandlerLayer(app, Layer.empty);
    dispose = web.dispose;
    return web.handler(request).catch(async (error) => {
      await web.dispose();
      throw error;
    });
  };
