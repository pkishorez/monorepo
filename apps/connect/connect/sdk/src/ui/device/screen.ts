import { Context, Effect, Layer, Stream } from 'effect';
import { ConnectUi } from '../connect-ui.ts';

export class Screen extends Context.Service<
  Screen,
  {
    /**
     * Hides a phone's tabs while it runs, and ends when the person presses Back or leaves the App's tab.
     *
     * Run it while something is open over the App, and interrupt it to let go
     * sooner. Of several running, Back ends the newest.
     */
    readonly untilBack: Effect.Effect<void>;
  }
>()('ConnectSdk/ui/Screen') {}

export const screenLayer = Layer.effect(
  Screen,
  Effect.map(ConnectUi, (connectUi) => ({
    untilBack: connectUi['Screen.HoldUntilBack']().pipe(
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
    Effect.flatMap(ConnectUi, (connectUi) =>
      connectUi['Screen.Watch']().pipe(
        Stream.runForEach(({ safeArea }) =>
          Effect.sync(() => {
            for (const side of SIDES)
              page.style.setProperty(`--safe-${side}`, `${safeArea[side]}px`);
          }),
        ),
        Effect.catch((error) =>
          Effect.logWarning('Connect gave no safe areas', error),
        ),
        Effect.forkScoped,
      ),
    ),
  );
