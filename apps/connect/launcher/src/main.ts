import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Effect, Layer, Schedule } from 'effect';
import { HttpRouter } from 'effect/http';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { about } from './about.ts';
import { forConnectServer } from './rpc/for-connect-server/index.ts';
import { aboutCloud } from './services/cloud/index.ts';

const serving = Effect.map(Config.Number('PORT'), (port) =>
  HttpRouter.serve(forConnectServer).pipe(
    Layer.provide(
      NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
    ),
  ),
);

const meeting = Effect.gen(function* () {
  const cloud = yield* aboutCloud(yield* Config.String('CLOUD_URL')).pipe(
    Effect.retry(Schedule.spaced('2 seconds')),
  );
  yield* Effect.log(compatibilityMessage(about.name, cloud));
});

NodeRuntime.runMain(
  Layer.launch(
    Layer.merge(
      Layer.unwrap(serving),
      Layer.effectDiscard(Effect.forkScoped(meeting)),
    ),
  ),
);
