import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Config, Effect, Layer } from 'effect';

export const listening = Layer.unwrap(
  Effect.map(Config.Number('PORT').pipe(Config.withDefault(0)), (port) =>
    NodeHttpServer.layer(createServer, { host: '127.0.0.1', port }),
  ),
);
