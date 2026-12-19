import { Effect, Queue } from 'effect';
import type { Layer } from 'effect';
import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { Runtime } from '@kestack/kabuki';
import { about } from './about.ts';
import { metOf, Server } from './actor-server/index.ts';
import type { Cloud } from './services/cloud/contract/index.ts';
import type { Launcher } from './services/launcher/contract/index.ts';

export const running = (layer: Layer.Layer<Cloud | Launcher>) =>
  Effect.gen(function* () {
    const { changes } = yield* Runtime.scoped(Server, { layer });
    const queue = yield* changes;
    const told = new Set<string>();
    while (true) {
      const met = metOf((yield* Queue.take(queue)).root.model);
      for (const provider of met.filter(({ name }) => !told.has(name))) {
        told.add(provider.name);
        yield* Effect.log(compatibilityMessage(about.name, provider));
      }
    }
  });
