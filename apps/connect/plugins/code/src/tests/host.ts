import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { Context, Effect, Layer, Schema, type Scope, Stream } from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServer,
} from 'effect/http';
import {
  Rpc,
  RpcClient,
  RpcGroup,
  RpcSerialization,
  RpcServer,
} from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import {
  type AnyPluginServer,
  Directory,
  type PluginServer,
} from '@kestack/connect/plugin';
import { listen } from '@kestack/connect/plugin/node';

export const TOKEN = 'the-token';

const TOKEN_HEADER = 'connect-token';

const HostStatus = Schema.Union([
  Schema.TaggedStruct('Starting', { line: Schema.String }),
  Schema.TaggedStruct('Ready', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);
type HostStatus = typeof HostStatus.Type;

class UnknownToken extends Schema.TaggedError<UnknownToken>()(
  'UnknownToken',
  {},
) {}

const HostApi = RpcGroup.make(
  Rpc.make('SetStatus', {
    payload: { status: HostStatus },
    success: Schema.Void,
    error: UnknownToken,
  }),
  Rpc.make('Directory', {
    success: Directory,
    error: UnknownToken,
    stream: true,
  }),
);

const NO_DIRECTORY: Directory = { computers: [] };

const freePort = Effect.promise(
  () =>
    new Promise<number>((resolve) => {
      const probe = createNetServer().listen(0, '127.0.0.1', () => {
        const address = probe.address();
        const port = typeof address === 'object' && address ? address.port : 0;
        probe.close(() => resolve(port));
      });
    }),
);

const fakeHost = (directory: Stream.Stream<Directory>) =>
  Effect.gen(function* () {
    const told: Array<HostStatus> = [];
    const known = (headers: Readonly<Record<string, string | undefined>>) =>
      headers[TOKEN_HEADER] === TOKEN;
    const handlers = HostApi.toLayer({
      SetStatus: ({ status }, { headers }) =>
        known(headers)
          ? Effect.sync(() => void told.push(status))
          : Effect.fail(new UnknownToken()),
      Directory: (_, { headers }) =>
        known(headers) ? directory : Stream.fail(new UnknownToken()),
    });
    const context = yield* Layer.build(
      HttpRouter.serve(
        RpcServer.layerHttp({
          group: HostApi,
          path: '/rpc',
          protocol: 'http',
        }).pipe(Layer.provide([handlers, RpcSerialization.layerNdjson])),
        { disableLogger: true },
      ).pipe(
        Layer.provideMerge(
          NodeHttpServer.layer(createServer, { port: 0, host: '127.0.0.1' }),
        ),
      ),
    );
    const address = Context.get(context, HttpServer.HttpServer).address;
    const port = 'port' in address ? address.port : 0;
    return { told, url: `http://127.0.0.1:${port}` };
  });

type ServerWithoutTools = PluginServer<any, never>;

export const serving = (
  server: AnyPluginServer | ServerWithoutTools,
  data: string,
  directory: Stream.Stream<Directory> = Stream.concat(
    Stream.make(NO_DIRECTORY),
    Stream.never,
  ),
) =>
  Effect.gen(function* () {
    const host = yield* fakeHost(directory);
    const port = yield* freePort;
    yield* listen(server as AnyPluginServer, {
      listen: `127.0.0.1:${port}`,
      data,
      assets: '/plugin-assets/c1/code/default',
      connectUrl: host.url,
      token: TOKEN,
    });
    return { told: host.told, at: `http://127.0.0.1:${port}` };
  });

export const clientAt = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  at: string,
): Effect.Effect<
  RpcClient.FromGroup<RpcGroup.RpcGroup<Rpcs>>,
  never,
  Scope.Scope
> =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolHttp({
        url: `${at}/rpc`,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.setHeader(TOKEN_HEADER, TOKEN),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
    return yield* RpcClient.make(group).pipe(Effect.provideContext(protocol));
  });
