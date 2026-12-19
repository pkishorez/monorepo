import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { forAppServer } from './rpc/for-app-server/index.ts';
import { forConnectUi } from './rpc/for-connect-ui/index.ts';
import { running } from './running.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { launcherLayer } from './services/launcher/real/index.ts';

const takeToken = Effect.gen(function* () {
  const token = yield* Config.Redacted('CONNECT_TOKEN').pipe(
    Config.withDefault(null),
  );
  delete process.env['CONNECT_TOKEN'];
  return token;
});

const program = Effect.gen(function* () {
  const port = yield* Config.Number('PORT').pipe(Config.withDefault(0));
  const services = Layer.merge(
    cloudLayer({
      url: yield* Config.String('CLOUD_URL'),
      token: yield* takeToken,
    }),
    launcherLayer(yield* Config.String('LAUNCHER_URL')),
  );
  yield* Layer.build(
    HttpRouter.serve(Layer.merge(forConnectUi, forAppServer)).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
      ),
    ),
  );
  yield* running(services);
});

NodeRuntime.runMain(Effect.scoped(program));
