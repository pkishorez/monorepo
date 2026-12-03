import { Effect, Layer } from 'effect';
import { Store } from '../../store/contract/index.ts';
import { Harnesses } from '../contract/index.ts';
import { openDrivers } from './drive/drive.ts';
import type { Edges } from './edges.ts';
import { openHarnesses } from './harnesses.ts';
import { askHarness } from './prompt.ts';

export const HarnessesReal = Layer.effect(
  Harnesses,
  Effect.gen(function* () {
    const edges = yield* Effect.context<Edges>();
    const store = yield* Store;
    const harnesses = yield* openHarnesses(store.settings);
    return Harnesses.of({
      ...harnesses,
      ask: (harness, cwd, prompt) =>
        askHarness(harness, cwd, prompt).pipe(Effect.provideContext(edges)),
      drivers: yield* openDrivers(harnesses.autoMode),
    });
  }),
);

export type { Edges } from './edges.ts';
