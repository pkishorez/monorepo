import { Effect } from 'effect';
import {
  installModel,
  loadModel,
  MODEL_BYTES,
  modelInstalled,
  PARAKEET,
} from './model.ts';
import {
  installRuntime,
  NPM_REGISTRY,
  requireSherpa,
  RUNTIME_BYTES,
  runtimeInstalled,
} from './runtime.ts';

export interface From {
  readonly model?: string;
  readonly registry?: string;
}

export const installed = (folder: string) =>
  Effect.map(
    Effect.all([runtimeInstalled(folder), modelInstalled(folder)]),
    ([runtime, model]) => runtime && model,
  );

export const install = (
  folder: string,
  progress: (fraction: number) => Effect.Effect<void>,
  from: From = {},
) => {
  const total = RUNTIME_BYTES + MODEL_BYTES;
  return Effect.gen(function* () {
    yield* installRuntime(folder, from.registry ?? NPM_REGISTRY, (done) =>
      progress(Math.min(RUNTIME_BYTES, done) / total),
    );
    yield* installModel(folder, from.model ?? PARAKEET, (done) =>
      progress((RUNTIME_BYTES + done) / total),
    );
  });
};

export const load = (folder: string) =>
  loadModel(folder, () => requireSherpa(folder));
