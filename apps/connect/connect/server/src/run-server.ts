import { Effect, Queue } from 'effect';
import type { Layer } from 'effect';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { Runtime } from '@kestack/kabuki';
import { about } from './about.ts';
import { metParts, Server } from './actor-server/index.ts';
import type { Pace } from './actor-server/index.ts';
import type { Cloud } from './services/cloud/contract/index.ts';
import type { Launcher } from './services/launcher/contract/index.ts';
import type { Tunnel } from './services/tunnel/contract/index.ts';

export interface Started {
  readonly computerId: string;
  readonly name: string;
  readonly version: string;
  readonly pace: Pace;
}

export const runServer = (
  layer: Layer.Layer<Cloud | Launcher | Tunnel>,
  input: Started,
) =>
  Effect.gen(function* () {
    const { changes } = yield* Runtime.scoped(Server, { layer, input });
    const queue = yield* changes;
    const told = new Set<string>();
    let was = '';
    while (true) {
      const { model, state } = (yield* Queue.take(queue)).root;
      for (const provider of metParts(model).filter(
        ({ name }) => !told.has(name),
      )) {
        told.add(provider.name);
        yield* Effect.log(compatibilityMessage(about.name, provider));
      }
      if (state._tag !== was) yield* Effect.log(`Connect is ${state._tag}`);
      was = state._tag;
    }
  });
