import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { Context, Effect, Layer, type Scope, Stream } from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServer,
} from 'effect/http';
import {
  type Rpc,
  RpcClient,
  type RpcGroup,
  RpcSerialization,
  RpcServer,
} from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import {
  type Directory,
  HOST_PATH,
  HostApi,
  type HostStatus,
  MCP_PATH,
  RPC_PATH,
  TOKEN_HEADER,
  UnknownToken,
} from '../contract/host/index.js';
import {
  type AnyPluginServer,
  assetsPath,
  type PluginServer,
} from '../contract/index.js';
import { listen } from './node.js';

export const TOKEN = 'the-token';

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

const fakeConnect = (directory: Stream.Stream<Directory>) =>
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
          path: HOST_PATH,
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

export interface Serving {
  readonly told: ReadonlyArray<HostStatus>;
  readonly at: string;
}

export const serving = (
  server: AnyPluginServer | PluginServer<any, never>,
  data: string,
  directory: Stream.Stream<Directory> = Stream.concat(
    Stream.make(NO_DIRECTORY),
    Stream.never,
  ),
): Effect.Effect<Serving, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const connect = yield* fakeConnect(directory);
    const port = yield* freePort;
    yield* listen(server as AnyPluginServer, {
      listen: `127.0.0.1:${port}`,
      data,
      assets: assetsPath('c1', server.contract.name, 'default'),
      connectUrl: connect.url,
      token: TOKEN,
    });
    return { told: connect.told, at: `http://127.0.0.1:${port}` };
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
        url: `${at}${RPC_PATH}`,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.setHeader(TOKEN_HEADER, TOKEN),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
    return yield* RpcClient.make(group).pipe(Effect.provideContext(protocol));
  });

const resultOf = async (answered: Response) => {
  const text = await answered.text();
  const json = text.startsWith('{')
    ? text
    : text
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5))
        .at(-1)!;
  return JSON.parse(json).result;
};

export type McpCall = (method: string, params: object) => Promise<any>;

export const mcpAt = async (at: string): Promise<McpCall> => {
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18',
    [TOKEN_HEADER]: TOKEN,
  };
  const opened = await fetch(`${at}${MCP_PATH}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 0,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '0.0.0' },
      },
    }),
  });
  if (opened.status !== 200)
    throw new Error(`MCP initialize answered ${opened.status}`);
  const session = {
    ...headers,
    'mcp-session-id': opened.headers.get('mcp-session-id') ?? '',
  };
  await fetch(`${at}${MCP_PATH}`, {
    method: 'POST',
    headers: session,
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    }),
  });
  let id = 1;
  return (method, params) =>
    fetch(`${at}${MCP_PATH}`, {
      method: 'POST',
      headers: session,
      body: JSON.stringify({ jsonrpc: '2.0', id: id++, method, params }),
    }).then(resultOf);
};
