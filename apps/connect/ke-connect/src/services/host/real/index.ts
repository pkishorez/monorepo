import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { dirname } from 'node:path';
import { Duration, Effect, Layer, Schedule } from 'effect';
import { HttpRouter } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import { HOST_PATH, HostApi } from '../../../server/rpc/host/contract/index.js';
import { type HostAnswers, Host, HostApiFailed } from '../contract/index.js';

const FREE_WITHIN = Duration.seconds(5);

const isPipe = (socket: string) => socket.startsWith('\\\\.\\pipe\\');

const listening = (socket: string) =>
  Effect.callback<boolean>((resume) => {
    const probe = connect({ path: socket });
    probe.once('connect', () => {
      probe.destroy();
      resume(Effect.succeed(true));
    });
    probe.once('error', () => resume(Effect.succeed(false)));
  });

const untilFree = (socket: string) =>
  listening(socket).pipe(
    Effect.repeat({
      while: (busy) => busy,
      schedule: Schedule.spaced('50 millis'),
    }),
    Effect.timeoutOrElse({
      duration: FREE_WITHIN,
      orElse: () =>
        Effect.fail(new Error('it is still in use by another process')),
    }),
  );

const routes = (answers: HostAnswers) =>
  RpcServer.layerHttp({
    group: HostApi,
    path: HOST_PATH,
    protocol: 'http',
  }).pipe(
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provide(
      HostApi.toLayer({
        Self: () => answers.self,
        Directory: () => answers.directory,
      }),
    ),
  );

const answer = (socket: string, answers: HostAnswers) =>
  Effect.gen(function* () {
    yield* untilFree(socket);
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
        new HostApiFailed({
          message: `Could not answer the Host API on ${socket}: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    ),
  );

export const layer = Layer.succeed(Host, Host.of({ answer }));
