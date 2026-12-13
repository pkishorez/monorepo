import { Effect, Layer } from 'effect';
import { Server } from '../contract/index.js';
import { forwarded } from './forwarded.js';
import { listen } from './server.js';

export const layer = Layer.succeed(Server, Server.of({ listen }));

export const layerAnswering = Layer.effect(
  Server,
  Effect.map(forwarded, (answer) =>
    Server.of({ listen: (options) => listen(options, answer) }),
  ),
);
