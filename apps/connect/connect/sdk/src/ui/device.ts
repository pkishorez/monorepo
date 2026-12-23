import { Context, Effect, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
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
    /** Hides Connect's tabs until its Scope closes. */
    readonly hold: Effect.Effect<void, never, Scope.Scope>;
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
    hold: cloudUi.FullScreen().pipe(
      Stream.runDrain,
      Effect.catch((error) =>
        Effect.logWarning('Connect kept its tabs in sight', error),
      ),
      Effect.forkScoped({ startImmediately: true }),
      Effect.asVoid,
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
