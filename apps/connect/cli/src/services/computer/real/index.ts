import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { Duration, Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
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
    Customs: () => answers.customs,
    CustomPage: ({ plugin }) => answers.customPage(plugin),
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

const answer = (socket: string, answers: ComputerAnswers) =>
  Effect.gen(function* () {
    if (!isPipe(socket)) {
      mkdirSync(dirname(socket), { recursive: true, mode: 0o700 });
      rmSync(socket, { force: true });
    }
    yield* Layer.build(
      HttpRouter.serve(routes(answers)).pipe(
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
