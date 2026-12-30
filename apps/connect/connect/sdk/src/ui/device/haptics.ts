import { Context, Effect, FiberSet, Layer } from 'effect';
import { onHaptic } from '@kestack/web-platform/ui/foundations';
import type { Haptic } from '../../connect/index.ts';
import { ConnectUi } from '../connect-ui.ts';

export type { Haptic };

export class Haptics extends Context.Service<
  Haptics,
  { readonly play: (haptic: Haptic) => Effect.Effect<void> }
>()('ConnectSdk/ui/Haptics') {}

export const hapticsLayer = Layer.effect(
  Haptics,
  Effect.gen(function* () {
    const connectUi = yield* ConnectUi;
    const play = (haptic: Haptic) =>
      Effect.ignore(connectUi['Haptics.Play']({ haptic }));
    const run = yield* FiberSet.makeRuntime();
    yield* Effect.acquireRelease(
      Effect.sync(() => onHaptic((name) => void run(play(name)))),
      (stop) => Effect.sync(stop),
    );
    return { play };
  }),
);
