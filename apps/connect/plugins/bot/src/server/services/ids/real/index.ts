import { Effect, Layer } from 'effect';
import { Ids } from '../contract/index.ts';

export const layer = Layer.succeed(
  Ids,
  Ids.of({ next: () => Effect.sync(() => crypto.randomUUID()) }),
);
