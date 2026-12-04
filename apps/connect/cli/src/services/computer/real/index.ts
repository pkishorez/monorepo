import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { Duration, Effect, Layer } from 'effect';
import { HttpRouter, HttpServerResponse } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import {
  fileOfPath,
  fileResponse,
  PACKAGES_PATH,
  REGISTRY_RPC_PATH,
  RegistryApi,
} from '@kestack/connect-registry';
import { ComputerApi } from '../../../server/rpc/computer/contract/index.js';
import {
  type ComputerAnswers,
  Computer,
  ComputerApiFailed,
} from '../contract/index.js';

export const LAST_LINES = 200;

const PATH = '/rpc';

const isPipe = (socket: string) => socket.startsWith('\\\\.\\pipe\\');

export const lastLines = (file: string) =>
  Effect.sync(() =>
    existsSync(file)
      ? readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .filter((line) => line !== '')
          .slice(-LAST_LINES)
      : [],
  );

const handlers = (answers: ComputerAnswers) =>
  ComputerApi.toLayer({
    ReportNow: () => answers.reportNow,
    Statuses: () => answers.statuses,
    Log: (instance) => Effect.flatMap(answers.logFile(instance), lastLines),
    Restart: (instance) => answers.restart(instance),
    AddPlugin: ({ source }) => answers.addPlugin(source),
    RemovePlugin: ({ name }) => answers.removePlugin(name),
  });

const packageFile = (answers: ComputerAnswers) =>
  HttpRouter.add('GET', `${PACKAGES_PATH}/*`, (request) => {
    const at = fileOfPath(request.url.split('?')[0] ?? '');
    return at === null
      ? Effect.succeed(HttpServerResponse.fromWeb(fileResponse(null)))
      : Effect.map(answers.registry.file(at.hash, at.file), (found) =>
          HttpServerResponse.fromWeb(fileResponse(found)),
        );
  });

const routes = (answers: ComputerAnswers) =>
  Layer.mergeAll(
    RpcServer.layerHttp({
      group: ComputerApi,
      path: PATH,
      protocol: 'websocket',
    }).pipe(Layer.provide(RpcSerialization.layerJson)),
    RpcServer.layerHttp({
      group: ComputerApi,
      path: PATH,
      protocol: 'http',
    }).pipe(Layer.provide(RpcSerialization.layerNdjson)),
  ).pipe(Layer.provide(handlers(answers)));

const registryRoutes = (answers: ComputerAnswers) =>
  Layer.mergeAll(
    RpcServer.layerHttp({
      group: RegistryApi,
      path: REGISTRY_RPC_PATH,
      protocol: 'websocket',
    }).pipe(Layer.provide(RpcSerialization.layerJson)),
    RpcServer.layerHttp({
      group: RegistryApi,
      path: REGISTRY_RPC_PATH,
      protocol: 'http',
    }).pipe(Layer.provide(RpcSerialization.layerNdjson)),
    packageFile(answers),
  ).pipe(
    Layer.provide(RegistryApi.toLayer({ List: () => answers.registry.list })),
  );

const answer = (socket: string, answers: ComputerAnswers) =>
  Effect.gen(function* () {
    if (!isPipe(socket)) {
      mkdirSync(dirname(socket), { recursive: true, mode: 0o700 });
      rmSync(socket, { force: true });
    }
    yield* Layer.build(
      HttpRouter.serve(
        Layer.mergeAll(routes(answers), registryRoutes(answers)),
      ).pipe(
        Layer.provide(
          NodeHttpServer.layer(createServer, {
            path: socket,
            gracefulShutdownTimeout: Duration.seconds(1),
          }),
        ),
      ),
    );
  }).pipe(
    Effect.mapError(
      (cause) =>
        new ComputerApiFailed({
          message: `Could not answer the Computer API on ${socket}: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    ),
  );

export const layer = Layer.succeed(Computer, Computer.of({ answer }));
