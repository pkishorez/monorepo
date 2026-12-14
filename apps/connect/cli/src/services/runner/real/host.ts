import { createServer } from 'node:http';
import { Context, Duration, Effect, Layer } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import { NodeHttpServer } from '@effect/platform-node';
import {
  HOST_PATH,
  HostApi,
  TOKEN_HEADER,
} from '@kestack/connect-plugin-contract/server';
import { type HostAnswers, HostFailed } from '../contract/index.js';

export const hostAddress = (platform: NodeJS.Platform = process.platform) =>
  platform === 'linux' ? '0.0.0.0' : '127.0.0.1';

const tokenOf = (headers: Readonly<Record<string, string | undefined>>) =>
  headers[TOKEN_HEADER] ?? '';

const routes = (answers: HostAnswers) =>
  RpcServer.layerHttp({
    group: HostApi,
    path: HOST_PATH,
    protocol: 'http',
  }).pipe(
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provide(
      HostApi.toLayer({
        SetStatus: ({ status }, { headers }) =>
          answers.setStatus(tokenOf(headers), status),
        Credential: (_, { headers }) => answers.credential(tokenOf(headers)),
        Models: (_, { headers }) => answers.models(tokenOf(headers)),
      }),
    ),
  );

export const host = (answers: HostAnswers) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      HttpRouter.serve(routes(answers), {
        disableLogger: true,
        disableListenLog: true,
      }).pipe(
        Layer.provideMerge(
          NodeHttpServer.layer(createServer, {
            port: 0,
            host: hostAddress(),
            gracefulShutdownTimeout: Duration.seconds(1),
          }),
        ),
      ),
    );
    const address = Context.get(context, HttpServer.HttpServer).address;
    return 'port' in address ? address.port : 0;
  }).pipe(
    Effect.mapError(
      (cause) =>
        new HostFailed({
          message: `Could not answer the Host API: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    ),
  );
