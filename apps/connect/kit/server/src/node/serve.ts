import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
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
} from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
  HttpStaticServer,
} from 'effect/http';
import { RpcClient, RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import {
  CHECKS_FLAG,
  DESCRIBE_FLAG,
  HOST_PATH,
  HOST_API_GENERATION,
  HostApi,
  type HostStatus,
  MCP_PATH,
  PluginEnv,
  RPC_PATH,
  sameSecret,
  TOKEN_HEADER,
} from '@kestack/connect-plugin-contract/server';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { failedChecks } from '../checks.js';
import type { PluginServer } from '../server.js';
import {
  mcpRoutes,
  rpcHandlers,
  started,
  toolHandlers,
  toolNames,
} from '../server.js';
import {
  AppsAway,
  type AppsService,
  type ModelsService,
  PluginCannotRun,
} from '../services.js';
import { diskFiles, FILES_DOOR, FILES_FOLDER } from './files.js';

const whyOf = (error: unknown): string =>
  error instanceof PluginCannotRun
    ? error.why
    : error instanceof Error
      ? error.message
      : String(error);

export interface PluginPlace {
  readonly listen: string;
  readonly data: string;
  readonly computer: string;
  readonly connectUrl: string;
  readonly token: string;
  readonly cloud: string | null;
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

const MODELS_WAIT = '5 seconds';

const fromEnv = (variable: string) => {
  const value = process.env[variable];
  if (!value) throw new NotStartedByConnect(variable);
  return value;
};

const placeFromEnv = (): PluginPlace => ({
  listen: fromEnv(PluginEnv.listen),
  data: fromEnv(PluginEnv.data),
  computer: fromEnv(PluginEnv.computer),
  connectUrl: fromEnv(PluginEnv.connectUrl),
  token: fromEnv(PluginEnv.connectToken),
  cloud: process.env[PluginEnv.cloud] ?? null,
});

const addressOf = (listen: string) => {
  const at = listen.lastIndexOf(':');
  const port = Number(listen.slice(at + 1));
  if (at <= 0 || !Number.isInteger(port))
    throw new Error(`${PluginEnv.listen} is not host:port: ${listen}`);
  return { host: listen.slice(0, at).replace(/^\[(.*)\]$/, '$1'), port };
};

export const hostClient = (place: PluginPlace) =>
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
    return {
      tell: (status: HostStatus) =>
        client.SetStatus({ status }).pipe(
          Effect.retry({
            schedule: Schedule.spaced(AGAIN_AFTER),
            times: TELL_TRIES,
          }),
        ),
      say: (status: HostStatus) => Effect.ignore(client.SetStatus({ status })),
      apps: {
        mcp:
          place.cloud === null
            ? Effect.fail(
                new AppsAway({ why: 'the Connect CLI here is too old' }),
              )
            : client.Credential().pipe(
                Effect.mapError((cause) => new AppsAway({ why: whyOf(cause) })),
                Effect.filterOrFail(
                  (credential) => credential !== '',
                  () =>
                    new AppsAway({ why: 'Connect has not been reached yet' }),
                ),
                Effect.map((credential) => ({
                  url: `${place.cloud}${MCP_PATH}`,
                  headers: { authorization: `Bearer ${credential}` },
                })),
              ),
      } satisfies AppsService,
      models: {
        list: client.Models().pipe(
          Effect.timeout(MODELS_WAIT),
          Effect.catchCause(() => Effect.succeed([])),
        ),
      } satisfies ModelsService,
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

const rpcRoutes = (plugin: PluginServer, handlers: Layer.Layer<any>) => {
  const group = plugin.definition.rpc;
  return Layer.mergeAll(
    RpcServer.layerHttp({ group, path: RPC_PATH, protocol: 'websocket' }).pipe(
      Layer.provide(RpcSerialization.layerJson),
    ),
    RpcServer.layerHttp({ group, path: RPC_PATH, protocol: 'http' }).pipe(
      Layer.provide(RpcSerialization.layerNdjson),
    ),
  ).pipe(Layer.provide(handlers));
};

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

const folderIn = (data: string, name: string) => {
  const folder = join(data, name);
  mkdirSync(folder, { recursive: true });
  return folder;
};

const serving = (
  plugin: PluginServer,
  place: PluginPlace,
  connect: {
    readonly say: (status: HostStatus) => Effect.Effect<void>;
    readonly apps: AppsService;
    readonly models: ModelsService;
  },
) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const { host, port } = addressOf(place.listen);
    const files = folderIn(place.data, FILES_FOLDER);
    const database = yield* Effect.cached(
      Effect.map(openDatabase(place.data), (opened) =>
        makeNodeSQLite({ database: opened }),
      ).pipe(Scope.provide(scope)),
    );
    const context = yield* started(plugin, {
      tables: {
        open: (source) =>
          Effect.gen(function* () {
            const bound = SQLite.bind(source, {
              database: yield* database,
              mode: 'persistent',
            });
            yield* bound.setup.pipe(
              Effect.mapError(
                (cause) =>
                  new PluginCannotRun({
                    why: `Its table ${source.meta.logicalName} cannot be opened: ${whyOf(cause)}`,
                  }),
              ),
            );
            return yield* Layer.buildWithScope(bound.layer, scope);
          }),
      },
      files: diskFiles(files, place.computer),
      status: {
        line: (text, kind = 'success') =>
          connect.say({ _tag: 'Line', text, kind }),
      },
      apps: connect.apps,
      models: connect.models,
    });
    const routes = Layer.mergeAll(
      rpcRoutes(plugin, rpcHandlers(plugin, context)),
      toolNames(plugin).length === 0
        ? Layer.empty
        : mcpRoutes(plugin, toolHandlers(plugin, context)),
      HttpStaticServer.layer({ root: files, prefix: FILES_DOOR }),
      onlyWithToken(place.token),
    );
    yield* Layer.build(
      HttpRouter.serve(routes as unknown as Layer.Layer<never>).pipe(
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
  plugin: PluginServer,
  place: PluginPlace,
): Effect.Effect<void, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const connect = yield* hostClient(place);
    yield* serving(plugin, place, connect).pipe(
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

const describe = (plugin: PluginServer) => {
  const {
    name,
    title,
    about,
    minCli,
    reach,
    takesLinks,
    runs,
    tools,
    tables,
    permissions,
  } = plugin.definition;
  return {
    name,
    title,
    about,
    minCli,
    contracts: { hostApi: HOST_API_GENERATION },
    ...(reach === undefined ? {} : { reach }),
    ...(takesLinks ? { takesLinks } : {}),
    ...(plugin.checks.length > 0 ? { checks: true } : {}),
    ...(runs.length > 1 ? {} : { runs }),
    mcp: tools.length > 0,
    tools,
    ...(Object.keys(permissions).length === 0 ? {} : { permissions }),
    tables: tables.map((table: Parameters<typeof TableSnapshot.capture>[0]) =>
      Effect.runSync(TableSnapshot.serialize(TableSnapshot.capture(table))),
    ),
  };
};

export const serve = (plugin: PluginServer): void => {
  if (process.argv.includes(DESCRIBE_FLAG)) {
    process.stdout.write(`${JSON.stringify(describe(plugin))}\n`);
    return;
  }
  if (process.argv.includes(CHECKS_FLAG)) {
    Effect.runPromise(failedChecks(plugin.checks)).then((failed) =>
      process.stdout.write(`\n${JSON.stringify(failed)}\n`, () =>
        process.exit(0),
      ),
    );
    return;
  }
  const program = Effect.suspend(() => listen(plugin, placeFromEnv())).pipe(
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
      console.error(
        `Plugin ${plugin.definition.name} failed:`,
        Cause.pretty(exit.cause),
      );
    process.exit(failed ? 1 : 0);
  });
};
