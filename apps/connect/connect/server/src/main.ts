import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Effect, Layer, Option } from 'effect';
import { Socket } from 'effect/socket';
import { CliPlatform } from '@kestack/cli-platform/node';
import type { Setup } from '@kestack/connect-contracts/launcher/for-connect-server';
import { runServer } from './run-server.ts';
import { nodeAccountsLayer } from './services/accounts/real/index.ts';
import { databaseAssistantDataLayer } from './services/assistant-data/real/index.ts';
import { nodeDiskLayer } from './services/disk/real/index.ts';
import { nodeFoldersLayer } from './services/folders/real/index.ts';
import { nodeForwardingLayer } from './services/forwarding/real/index.ts';
import { nodeLocalAppsLayer } from './services/local-apps/real/index.ts';
import { signedShownFilesLayer } from './services/shown-files/real/index.ts';
import { localTunnelLayer } from './services/tunnel/local/index.ts';
import { portlessTunnelLayer } from './services/tunnel/portless/index.ts';
import { cloudflareTunnelLayer } from './services/tunnel/real/index.ts';
import { diskUploadFilesLayer } from './services/upload-files/real/index.ts';

const takeKey = Effect.gen(function* () {
  const key = yield* Config.String('LAUNCHER_KEY');
  delete process.env['LAUNCHER_KEY'];
  return key;
});

const platform = ({ environment, folder }: Setup) =>
  CliPlatform.layer({ app: 'connect', environment, folder });

const tunnelFor =
  (portlessName: Option.Option<string>) => (local: string, setup: Setup) => {
    if (setup.environment !== 'local')
      return cloudflareTunnelLayer(local).pipe(Layer.provide(platform(setup)));
    return Option.match(portlessName, {
      onNone: () => localTunnelLayer(local),
      onSome: (name) => portlessTunnelLayer(local, name),
    });
  };

const program = Effect.gen(function* () {
  return yield* runServer({
    launcher: {
      url: yield* Config.String('LAUNCHER_URL'),
      key: yield* takeKey,
    },
    tunnel: tunnelFor(yield* Config.option(Config.String('PORTLESS_NAME'))),
    computer: (setup) =>
      Layer.mergeAll(
        nodeForwardingLayer,
        nodeLocalAppsLayer(`${setup.userFolder}/sources`),
        nodeAccountsLayer(`${setup.userFolder}/accounts`),
        signedShownFilesLayer,
      ).pipe(
        Layer.provideMerge(
          Layer.mergeAll(
            nodeFoldersLayer,
            databaseAssistantDataLayer(`${setup.userFolder}/connect.sqlite`),
            diskUploadFilesLayer(`${setup.userFolder}/uploads`),
          ),
        ),
        Layer.provide(nodeDiskLayer),
        Layer.provideMerge(platform(setup)),
      ),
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
