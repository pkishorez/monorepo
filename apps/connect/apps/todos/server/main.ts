import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Config, Effect, Layer, Schedule } from 'effect';
import { HttpRouter } from 'effect/http';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { about } from './about.ts';
import { forAppUi } from './rpc/for-app-ui/index.ts';
import { aboutConnectServer } from './services/connect-server/index.ts';

const serving = Effect.map(Config.Number('PORT'), (port) =>
  HttpRouter.serve(forAppUi).pipe(
    Layer.provide(
      NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
    ),
  ),
);

const meeting = Effect.gen(function* () {
  const connect = yield* aboutConnectServer(
    yield* Config.String('CONNECT_SERVER_URL'),
  ).pipe(Effect.retry(Schedule.spaced('2 seconds')));
  yield* Effect.log(compatibilityMessage(about.name, connect));
});

NodeRuntime.runMain(
  Layer.launch(
    Layer.merge(
      Layer.unwrap(serving),
      Layer.effectDiscard(Effect.forkScoped(meeting)),
    ),
  ),
);
