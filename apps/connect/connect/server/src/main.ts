import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { hostname } from 'node:os';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Context, Effect, Layer, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { CliPlatform } from '@kestack/cli-platform';
import manifest from '../package.json' with { type: 'json' };
import { handlersForConnectUi } from './rpc/for-connect-ui/index.ts';
import { runServer } from './run-server.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { launcherLayer, askSetup } from './services/launcher/real/index.ts';
import {
  localTunnelLayer,
  cloudflareTunnelLayer,
} from './services/tunnel/real/index.ts';

const pace = {
  again: 5_000,
  longest: 5 * 60_000,
};

const takeKey = Effect.gen(function* () {
  const key = yield* Config.String('LAUNCHER_KEY');
  delete process.env['LAUNCHER_KEY'];
  return key;
});

const program = Effect.gen(function* () {
  const launcher = yield* Config.String('LAUNCHER_URL');
  const setup = yield* askSetup({ url: launcher, key: yield* takeKey });
  const name = hostname().replace(/\.local$/, '');
  const key = randomBytes(32).toString('base64url');
  const port = yield* Config.Number('PORT').pipe(Config.withDefault(0));
  const served = yield* Layer.build(
    HttpRouter.serve(handlersForConnectUi({ name, key })).pipe(
      Layer.provideMerge(
        NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
      ),
    ),
  );
  const local = HttpServer.formatAddress(
    Context.get(served, HttpServer.HttpServer).address,
  );
  const services = Layer.mergeAll(
    cloudLayer({
      url: setup.cloud,
      token: Redacted.make(setup.token),
      key: Redacted.make(key),
    }),
    launcherLayer(launcher),
    setup.environment === 'local'
      ? localTunnelLayer(local)
      : cloudflareTunnelLayer(local).pipe(
          Layer.provide(
            CliPlatform.layer({
              app: 'connect',
              environment: setup.environment,
            }),
          ),
        ),
  );
  yield* runServer(services, {
    computerId: setup.computerId,
    name,
    version: manifest.version,
    pace,
  });
});

NodeRuntime.runMain(Effect.scoped(program));
