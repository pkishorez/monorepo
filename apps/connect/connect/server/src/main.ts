import { createServer } from 'node:http';
import { hostname } from 'node:os';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Effect, Layer } from 'effect';
import { Socket } from 'effect/socket';
import { CliPlatform } from '@kestack/cli-platform/node';
import { runServer } from './run-server.ts';
import { nodeForwardingLayer } from './services/forwarding/real/index.ts';
import { localTunnelLayer } from './services/tunnel/local/index.ts';
import { cloudflareTunnelLayer } from './services/tunnel/real/index.ts';

const takeKey = Effect.gen(function* () {
  const key = yield* Config.String('LAUNCHER_KEY');
  delete process.env['LAUNCHER_KEY'];
  return key;
});

const program = Effect.gen(function* () {
  const port = yield* Config.Number('PORT').pipe(Config.withDefault(0));
  return yield* runServer({
    name: hostname().replace(/\.local$/, ''),
    launcher: {
      url: yield* Config.String('LAUNCHER_URL'),
      key: yield* takeKey,
    },
    tunnel: (local, environment) =>
      environment === 'local'
        ? localTunnelLayer(local)
        : cloudflareTunnelLayer(local).pipe(
            Layer.provide(CliPlatform.layer({ app: 'connect', environment })),
          ),
    computer: (environment) =>
      Layer.merge(
        CliPlatform.layer({ app: 'connect', environment }),
        nodeForwardingLayer,
      ),
  }).pipe(
    Effect.provide(
      Layer.merge(
        NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
        Socket.layerWebSocketConstructorGlobal,
      ),
    ),
  );
});

NodeRuntime.runMain(Effect.scoped(program));
