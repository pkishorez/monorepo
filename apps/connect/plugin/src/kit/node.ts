import { mkdirSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, relative, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  Cause,
  Duration,
  Effect,
  Exit,
  Fiber,
  Layer,
  Schedule,
  Scope,
  Stream,
} from 'effect';
import { McpProtocol, McpServer, type Toolkit } from 'effect/ai';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
  HttpStaticServer,
} from 'effect/http';
import {
  type Rpc,
  RpcClient,
  type RpcGroup,
  RpcSerialization,
  RpcServer,
} from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import {
  DESCRIBE_FLAG,
  type Directory,
  HOST_PATH,
  HostApi,
  HTTP_PATH,
  type HostStatus,
  MCP_PATH,
  PluginEnv,
  RPC_PATH,
  sameSecret,
  TOKEN_HEADER,
} from '../contract/host/index.js';
import {
  type AnyPluginServer,
  ConnectServerHost,
  Plugin,
  PluginCannotRun,
  type PluginRoutes,
} from '../contract/index.js';
import { ASSETS_DOOR } from '../contract/link/index.js';
import { assetsAt } from './assets.js';

const whyOf = (error: unknown): string =>
  error instanceof PluginCannotRun
    ? error.why
    : error instanceof Error
      ? error.message
      : String(error);

export interface PluginPlace {
  readonly listen: string;
  readonly data: string;
  readonly assets: string;
  readonly connectUrl: string;
  readonly token: string;
}

export class NotStartedByConnect extends Error {
  constructor(variable: string) {
    super(
      `${variable} is not set: a Plugin is started by ke-connect, which sets it`,
    );
  }
}

const BUSY_TIMEOUT = 5_000;

const TELL_TRIES = 10;

const AGAIN_AFTER = '200 millis';

const fromEnv = (variable: string) => {
  const value = process.env[variable];
  if (!value) throw new NotStartedByConnect(variable);
  return value;
};

export const placeFromEnv = (): PluginPlace => ({
  listen: fromEnv(PluginEnv.listen),
  data: fromEnv(PluginEnv.data),
  assets: fromEnv(PluginEnv.assets),
  connectUrl: fromEnv(PluginEnv.connectUrl),
  token: fromEnv(PluginEnv.connectToken),
});

const addressOf = (listen: string) => {
  const at = listen.lastIndexOf(':');
  const port = Number(listen.slice(at + 1));
  if (at <= 0 || !Number.isInteger(port))
    throw new Error(`${PluginEnv.listen} is not host:port: ${listen}`);
  return { host: listen.slice(0, at).replace(/^\[(.*)\]$/, '$1'), port };
};

const hostClient = (place: PluginPlace) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolHttp({
        url: `${place.connectUrl.replace(/\/+$/, '')}${HOST_PATH}`,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.setHeader(TOKEN_HEADER, place.token),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
    const client = yield* RpcClient.make(HostApi).pipe(
      Effect.provideContext(protocol),
    );
    const tell = (status: HostStatus) =>
      client.SetStatus({ status }).pipe(
        Effect.retry({
          schedule: Schedule.spaced(AGAIN_AFTER),
          times: TELL_TRIES,
        }),
      );
    const say = (status: HostStatus) =>
      Effect.ignore(client.SetStatus({ status }));
    return {
      tell,
      say,
      directory: client
        .Directory()
        .pipe(
          Stream.retry(Schedule.spaced(AGAIN_AFTER)),
          Stream.repeat(Schedule.spaced(AGAIN_AFTER)),
          Stream.changes,
          Stream.orDie,
        ),
    };
  });

const openDatabase = (data: string) =>
  Effect.acquireRelease(
    Effect.try({
      try: () => {
        mkdirSync(data, { recursive: true, mode: 0o700 });
        return new DatabaseSync(join(data, 'plugin.db'), {
          timeout: BUSY_TIMEOUT,
        });
      },
      catch: (cause) =>
        new PluginCannotRun({
          why: `Its database in ${data} cannot be opened: ${whyOf(cause)}`,
        }),
    }),
    (database) => Effect.sync(() => database.close()),
  );

const routesOf = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<Rpc.ToHandler<Rpcs>>,
) =>
  Layer.mergeAll(
    RpcServer.layerHttp({ group, path: RPC_PATH, protocol: 'websocket' }).pipe(
      Layer.provide(RpcSerialization.layerJson),
    ),
    RpcServer.layerHttp({ group, path: RPC_PATH, protocol: 'http' }).pipe(
      Layer.provide(RpcSerialization.layerNdjson),
    ),
  ).pipe(Layer.provide(handlers));

const mcpOf = (name: string, about: string) =>
  McpServer.layerHttp({
    name,
    version: '1',
    instructions: about,
    path: MCP_PATH,
    protocols: [
      McpProtocol.v2025_11_25,
      McpProtocol.v2025_06_18,
      McpProtocol.v2025_03_26,
    ],
    allowSessionTermination: true,
  });

const httpOf = (routes: PluginRoutes) =>
  routes.length === 0
    ? Layer.empty
    : HttpRouter.addAll(routes, { prefix: HTTP_PATH });

const onlyWithToken = (token: string) =>
  HttpRouter.middleware(
    (httpEffect) =>
      Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
        sameSecret(request.headers[TOKEN_HEADER] ?? '', token)
          ? httpEffect
          : Effect.succeed(HttpServerResponse.empty({ status: 401 })),
      ),
    { global: true },
  );

const ASSETS_FOLDER = 'assets';

const filesIn = (folder: string): ReadonlyArray<string> =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'),
    )
    .sort();

const assetsOf = (place: PluginPlace) => {
  const folder = join(place.data, ASSETS_FOLDER);
  mkdirSync(folder, { recursive: true });
  return { folder, host: assetsAt(place.assets, () => filesIn(folder)) };
};

const handlersOf = (
  server: AnyPluginServer,
  host: ConnectServerHost['Service'],
) =>
  Effect.gen(function* () {
    const { contract } = server;
    const made = yield* server.make.pipe(
      Effect.provideService(ConnectServerHost, Plugin.hostFor(server, host)),
    );
    const rpc = Layer.mergeAll(
      routesOf(contract.api, contract.api.toLayer(made.api)),
      httpOf(made.http ?? []),
    );
    if (contract.tools === null || !('tools' in made)) return rpc;
    const toolkit: Toolkit.Toolkit<any> =
      contract.tools as Toolkit.Toolkit<any>;
    const tools = McpServer.toolkit(toolkit).pipe(
      Layer.provide(toolkit.toLayer(made.tools as Toolkit.HandlersFrom<any>)),
      Layer.provideMerge(mcpOf(contract.name, contract.about)),
    );
    return Layer.mergeAll(rpc, tools);
  });

interface HostCalls {
  readonly tell: (status: HostStatus) => Effect.Effect<void, unknown>;
  readonly say: (status: HostStatus) => Effect.Effect<void>;
  readonly directory: Stream.Stream<Directory>;
}

const serving = (
  server: AnyPluginServer,
  place: PluginPlace,
  connect: HostCalls,
) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const { host, port } = addressOf(place.listen);
    const assets = assetsOf(place);
    const database = yield* Effect.cached(
      Effect.map(openDatabase(place.data), (opened) =>
        makeNodeSQLite({ database: opened }),
      ).pipe(Scope.provide(scope)),
    );
    const routes = yield* handlersOf(
      server,
      ConnectServerHost.of({
        table: (source) =>
          Effect.gen(function* () {
            const bound = SQLite.bind(source, {
              database: yield* database,
              mode: 'persistent',
            });
            yield* bound.setup.pipe(
              Effect.mapError(
                (cause) =>
                  new PluginCannotRun({
                    why: `Its table ${source.logicalName} cannot be opened: ${whyOf(cause)}`,
                  }),
              ),
            );
            return yield* Layer.buildWithScope(bound.layer, scope);
          }),
        status: (text, kind) => connect.say({ _tag: 'Line', text, kind }),
        directory: connect.directory,
        assets: assets.host,
      }),
    );
    const files = HttpStaticServer.layer({
      root: assets.folder,
      prefix: ASSETS_DOOR,
    });
    yield* Layer.build(
      HttpRouter.serve(
        Layer.mergeAll(routes, files, onlyWithToken(place.token)),
      ).pipe(
        Layer.provide(
          NodeHttpServer.layer(createServer, {
            port,
            host,
            gracefulShutdownTimeout: Duration.seconds(1),
          }),
        ),
      ),
    );
  });

export const listen = (
  server: AnyPluginServer,
  place: PluginPlace,
): Effect.Effect<void, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const connect = yield* hostClient(place);
    yield* serving(server, place, connect).pipe(
      Effect.tapCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.void
          : connect
              .tell({ _tag: 'Failed', why: whyOf(Cause.squash(cause)) })
              .pipe(Effect.ignore),
      ),
    );
    yield* connect.tell({ _tag: 'Ready' });
  });

export const serve = (server: AnyPluginServer): void => {
  const { name, title, about, mcp, uses } = server.contract;
  if (process.argv.includes(DESCRIBE_FLAG)) {
    const tables = server.tables.map((table) =>
      Effect.runSync(TableSnapshot.serialize(TableSnapshot.capture(table))),
    );
    process.stdout.write(
      `${JSON.stringify({ name, title, about, mcp, uses, tables })}\n`,
    );
    return;
  }
  const program = Effect.suspend(() => listen(server, placeFromEnv())).pipe(
    Effect.andThen(Effect.never),
    Effect.scoped,
  );
  const fiber = Effect.runFork(program);
  const stop = () => {
    Effect.runFork(Fiber.interrupt(fiber));
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  fiber.addObserver((exit) => {
    const failed = Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause);
    if (failed)
      console.error(`Plugin ${name} failed:`, Cause.pretty(exit.cause));
    process.exit(failed ? 1 : 0);
  });
};
