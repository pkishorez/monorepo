import { Effect, Layer } from 'effect';
import { Setup, type Tool } from '../contract/index.ts';

export const fakeSetup = (state: SetupKnobs): Layer.Layer<Setup> =>
  Layer.succeed(Setup, {
    missing: Effect.sync(() => state.missing),
    install: (missing) => `brew install ${missing.join(' ')}`,
  });

export interface SetupKnobs {
  readonly missing: ReadonlyArray<Tool>;
}
