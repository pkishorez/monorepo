import { Effect, Layer, Ref } from 'effect';
import {
  type Harness,
  type Model,
  MODELS,
} from '../../../../contract/index.ts';
import { Harnesses } from '../contract/index.ts';
import { detect } from './detect.ts';
import { openDrivers } from './drive/drive.ts';
import type { Edges } from './edges.ts';
import { askHarness } from './prompt.ts';

export const HarnessesReal = Layer.effect(
  Harnesses,
  Effect.gen(function* () {
    const edges = yield* Effect.context<Edges>();
    const models = yield* Ref.make<ReadonlyMap<Harness, ReadonlyArray<Model>>>(
      new Map(),
    );
    const autoMode = (harness: Harness, model: string) =>
      Effect.map(
        Ref.get(models),
        (known) =>
          (known.get(harness) ?? MODELS[harness]).find(({ id }) => id === model)
            ?.autoMode ?? true,
      );
    return Harnesses.of({
      found: (harness) =>
        detect(harness).pipe(
          Effect.provideContext(edges),
          Effect.tap((detected) =>
            Ref.update(models, (known) =>
              new Map(known).set(harness, detected.models),
            ),
          ),
        ),
      ask: (harness, cwd, prompt) =>
        askHarness(harness, cwd, prompt).pipe(Effect.provideContext(edges)),
      drivers: yield* openDrivers(autoMode),
    });
  }),
);

export type { Edges } from './edges.ts';
