import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Effect, Layer } from 'effect';
import { Socket } from 'effect/socket';
import { CliPlatform } from '@kestack/cli-platform/node';
import type { Setup } from '@kestack/connect-contracts/launcher/for-connect-server';
import { runServer } from './run-server.ts';
import { nodeForwardingLayer } from './services/forwarding/real/index.ts';
import { localTunnelLayer } from './services/tunnel/local/index.ts';
import { cloudflareTunnelLayer } from './services/tunnel/real/index.ts';

const takeKey = Effect.gen(function* () {
  const key = yield* Config.String('LAUNCHER_KEY');
  delete process.env['LAUNCHER_KEY'];
  return key;
});

const platform = ({ environment, folder }: Setup) =>
  CliPlatform.layer({ app: 'connect', environment, folder });

const program = Effect.gen(function* () {
  const version = process.env['CONNECT_VERSION'];
  return yield* runServer({
    launcher: {
      url: yield* Config.String('LAUNCHER_URL'),
      key: yield* takeKey,
    },
    ...(version === undefined || version === '' ? {} : { version }),
    tunnel: (local, setup) =>
      setup.environment === 'local'
        ? localTunnelLayer(local)
        : cloudflareTunnelLayer(local).pipe(Layer.provide(platform(setup))),
    computer: (setup) => Layer.merge(platform(setup), nodeForwardingLayer),
  }).pipe(
    Effect.scoped,
    Effect.provide(
      Layer.merge(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port: 0,
          gracefulShutdownTimeout: '1 second',
        }),
        Socket.layerWebSocketConstructorGlobal,
      ),
    ),
  );
});

NodeRuntime.runMain(program);
