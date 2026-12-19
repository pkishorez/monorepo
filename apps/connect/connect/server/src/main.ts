import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { hostname } from 'node:os';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Context, Effect, Layer, Redacted } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { CliPlatform } from '@kestack/cli-platform';
import manifest from '../package.json' with { type: 'json' };
import { forAppServer } from './rpc/for-app-server/index.ts';
import { forConnectUi } from './rpc/for-connect-ui/index.ts';
import { running } from './running.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { launcherLayer, setupFrom } from './services/launcher/real/index.ts';
import { tunnelLayer } from './services/tunnel/real/index.ts';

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
  const setup = yield* setupFrom({ url: launcher, key: yield* takeKey });
  const port = yield* Config.Number('PORT').pipe(Config.withDefault(0));
  const served = yield* Layer.build(
    HttpRouter.serve(Layer.merge(forConnectUi, forAppServer)).pipe(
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
      key: Redacted.make(randomBytes(32).toString('base64url')),
    }),
    launcherLayer(launcher),
    tunnelLayer(local).pipe(
      Layer.provide(
        CliPlatform.layer({ app: 'connect', environment: setup.environment }),
      ),
    ),
  );
  yield* running(services, {
    computerId: setup.computerId,
    name: hostname().replace(/\.local$/, ''),
    version: manifest.version,
    pace,
  });
});

NodeRuntime.runMain(Effect.scoped(program));
