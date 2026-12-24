import { Context, Effect, Layer, Stream } from 'effect';
import type { Pattern } from '../connect/index.ts';
import type { Refused } from '../app-contract/index.ts';
import { CloudUi, refused } from './cloud-ui.ts';

export type { Pattern };

export class Haptics extends Context.Service<
  Haptics,
  { readonly play: (pattern: Pattern) => Effect.Effect<void, Refused> }
>()('ConnectSdk/ui/Haptics') {}

export class FullScreen extends Context.Service<
  FullScreen,
  {
    /** Hides Connect's tabs on a phone while it runs, and ends when the person presses Back or leaves the App's tab. */
    readonly untilBack: Effect.Effect<void>;
  }
>()('ConnectSdk/ui/FullScreen') {}

export const hapticsLayer = Layer.effect(
  Haptics,
  Effect.map(CloudUi, (cloudUi) => ({
    play: (pattern) =>
      cloudUi.PlayHaptic({ pattern }).pipe(Effect.mapError(refused)),
  })),
);

export const fullScreenLayer = Layer.effect(
  FullScreen,
  Effect.map(CloudUi, (cloudUi) => ({
    untilBack: cloudUi.FullScreen().pipe(
      Stream.runDrain,
      Effect.catch((error) =>
        Effect.andThen(
          Effect.logWarning('Connect kept its tabs in sight', error),
          Effect.never,
        ),
      ),
    ),
  })),
);

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

export const safeAreaLayer = (page: HTMLElement) =>
  Layer.effectDiscard(
    Effect.flatMap(CloudUi, (cloudUi) =>
      cloudUi.SafeArea().pipe(
        Stream.runForEach((area) =>
          Effect.sync(() => {
            for (const side of SIDES)
              page.style.setProperty(`--safe-${side}`, `${area[side]}px`);
          }),
        ),
        Effect.catch((error) =>
          Effect.logWarning('Connect gave no safe areas', error),
        ),
        Effect.forkScoped,
      ),
    ),
  );
