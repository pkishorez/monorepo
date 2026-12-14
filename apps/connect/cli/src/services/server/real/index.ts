import { Effect, Layer, type Scope } from 'effect';
import { type Forwarded, Server } from '../contract/index.js';
import { forwarded } from '../../../server/index.js';
import { listen } from './server.js';

export const layer = Layer.succeed(Server, Server.of({ listen }));

export const layerOver = <E, R>(
  answer: Effect.Effect<Forwarded, E, R | Scope.Scope>,
) =>
  Layer.effect(
    Server,
    Effect.map(answer, (answered) =>
      Server.of({ listen: (options) => listen(options, answered) }),
    ),
  );

export const layerAnswering = layerOver(forwarded);
