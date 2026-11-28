import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  Cause,
  Duration,
  Effect,
  Exit,
  Fiber,
  Layer,
  Schedule,
  Stream,
} from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';
import {
  type Rpc,
  RpcClient,
  type RpcGroup,
  RpcSerialization,
  RpcServer,
} from 'effect/rpc';
import { NodeHttpClient, NodeHttpServer } from '@effect/platform-node';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import {
  failedMessage,
  MCP_PATH,
  PluginEnv,
  type PluginFolders,
  READY,
  RPC_PATH,
  stepMessage,
} from '../http/plugin/contract/index.js';
import { HOST_PATH, HostApi } from '../server/rpc/host/contract/index.js';
import {
  PluginCannotRun,
  PluginHost,
  type PluginHostService,
  type PluginServer,
} from './plugin.js';

export type Tell = (message: object) => Effect.Effect<void>;

export class NotStartedByConnect extends Error {
  constructor(variable: string) {
    super(
      `${variable} is not set: a Plugin is started by ke-connect, which sets it`,
    );
  }
}

const BUSY_TIMEOUT = 5_000;

const fromEnv = (variable: string) => {
  const value = process.env[variable];
  if (!value) throw new NotStartedByConnect(variable);
  return value;
};

const isPipe = (socket: string) => socket.startsWith('\\\\.\\pipe\\');

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const toConnect: Tell = (message) =>
  Effect.callback<void>((resume) => {
    if (process.send === undefined) return resume(Effect.void);
    process.send(message, () => resume(Effect.void));
  });

export const routes = <Rpcs extends Rpc.Any, E, R>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<Rpc.ToHandler<Rpcs>, E, R>,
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

const openDatabase = (folders: PluginFolders) =>
  Effect.acquireRelease(
    Effect.try({
      try: () => {
        mkdirSync(folders.data, { recursive: true, mode: 0o700 });
        return new DatabaseSync(join(folders.data, 'plugin.db'), {
          timeout: BUSY_TIMEOUT,
        });
      },
      catch: (cause) =>
        new PluginCannotRun({
          why: `Its database in ${folders.data} cannot be opened: ${messageOf(cause)}`,
        }),
    }),
    (database) => Effect.sync(() => database.close()),
  );

const SELF_TRIES = 50;

const AGAIN_AFTER = '200 millis';

type HostCalls = Pick<PluginHostService, 'self' | 'directory'>;

const notStarted = (variable: string): HostCalls => ({
  self: Effect.die(new NotStartedByConnect(variable)),
  directory: Stream.die(new NotStartedByConnect(variable)),
});

const hostAt = (socket: string) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolHttp({ url: `http://localhost${HOST_PATH}` }).pipe(
        Layer.provide([
          NodeHttpClient.layerNodeHttpOptions({ socketPath: socket }),
          RpcSerialization.layerNdjson,
        ]),
      ),
    );
    const client = yield* RpcClient.make(HostApi).pipe(
      Effect.provideContext(protocol),
    );
    return {
      self: client.Self().pipe(
        Effect.retry({
          schedule: Schedule.spaced(AGAIN_AFTER),
          times: SELF_TRIES,
        }),
        Effect.orDie,
      ),
      directory: client
        .Directory()
        .pipe(
          Stream.retry(Schedule.spaced(AGAIN_AFTER)),
          Stream.repeat(Schedule.spaced(AGAIN_AFTER)),
          Stream.changes,
          Stream.orDie,
        ),
    } satisfies HostCalls;
  });

export const listen = <Rpcs extends Rpc.Any, S, E>(
  server: PluginServer<Rpcs, S, E>,
  socket: string,
  folders: PluginFolders,
  tell: Tell = toConnect,
  hostSocket: string | null = null,
) =>
  Effect.gen(function* () {
    if (!isPipe(socket)) {
      mkdirSync(dirname(socket), { recursive: true, mode: 0o700 });
      rmSync(socket, { force: true });
    }
    const driver = makeNodeSQLite({ database: yield* openDatabase(folders) });
    const calls =
      hostSocket === null
        ? notStarted(PluginEnv.host)
        : yield* hostAt(hostSocket);
    const host = PluginHost.of({
      ...calls,
      name: server.contract.name,
      folders,
      table: (source) =>
        Layer.unwrap(
          SQLite.setup(source, { database: driver, mode: 'persistent' }).pipe(
            Effect.mapError(
              (cause) =>
                new PluginCannotRun({
                  why: `Its table ${source.logicalName} cannot be opened: ${messageOf(cause)}`,
                }),
            ),
            Effect.as(SQLite.make(source, { database: driver }).layer),
          ),
        ),
      step: (text) => tell(stepMessage(text)),
    });
    const services = yield* Layer.build(
      server.services.pipe(Layer.provide(Layer.succeed(PluginHost, host))),
    );
    const given = Layer.succeedContext(services);
    const rpc = routes(
      server.contract.api,
      server.api.pipe(Layer.provide(given)),
    );
    const mcp =
      server.mcp === null
        ? Layer.empty
        : server.mcp.pipe(
            Layer.provide(given),
            Layer.provideMerge(
              mcpOf(server.contract.name, server.contract.about),
            ),
          );
    yield* Layer.build(
      HttpRouter.serve(Layer.mergeAll(rpc, mcp) as Layer.Layer<never, E>).pipe(
        Layer.provide(
          NodeHttpServer.layer(createServer, {
            path: socket,
            gracefulShutdownTimeout: Duration.seconds(1),
          }),
        ),
      ),
    );
  });

const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof PluginCannotRun ? error.why : messageOf(error);
};

export const serve = <Rpcs extends Rpc.Any, S, E>(
  server: PluginServer<Rpcs, S, E>,
): void => {
  const name = server.contract.name;
  const program = Effect.suspend(() =>
    listen(
      server,
      fromEnv(PluginEnv.socket),
      {
        data: fromEnv(PluginEnv.data),
        state: fromEnv(PluginEnv.state),
        cache: fromEnv(PluginEnv.cache),
      },
      toConnect,
      process.env[PluginEnv.host] || null,
    ),
  ).pipe(
    Effect.andThen(toConnect(READY)),
    Effect.andThen(Effect.never),
    Effect.tapCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.void
        : toConnect(failedMessage(whyOf(cause))),
    ),
    Effect.scoped,
  );
  const fiber = Effect.runFork(program);
  const stop = () => {
    Effect.runFork(Fiber.interrupt(fiber));
  };
  process.once('SIGTERM', stop);
  process.once('disconnect', stop);
  fiber.addObserver((exit) => {
    const failed = Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause);
    if (failed)
      console.error(`Plugin ${name} failed:`, Cause.pretty(exit.cause));
    process.exit(failed ? 1 : 0);
  });
};
