import { Context, Effect, Layer, SubscriptionRef } from 'effect';
import {
  displayModeQuery,
  INSTALLED_MODES,
  isBrowser,
  lazyService,
  listen,
  readDisplayMode,
  useSubscriptionRef,
} from '../../shared/index.js';
import type { DisplayModeValue } from '../../shared/index.js';

/** How the page is shown: in a browser tab or as an installed app. */
export class DisplayMode extends Context.Service<
  DisplayMode,
  { readonly mode: SubscriptionRef.SubscriptionRef<DisplayModeValue> }
>()('@kestack/web-platform/pwa/DisplayMode') {
  static readonly layer: Layer.Layer<DisplayMode> = Layer.effect(
    this,
    Effect.gen(function* () {
      const mode = yield* SubscriptionRef.make(readDisplayMode());
      if (isBrowser() && typeof window.matchMedia === 'function') {
        const refresh = () =>
          Effect.runSync(SubscriptionRef.set(mode, readDisplayMode()));
        for (const value of INSTALLED_MODES) {
          yield* listen(displayModeQuery(value), 'change', refresh);
        }
      }
      return { mode };
    }),
  );
}

export type { DisplayModeValue };

const useDisplayModeService = lazyService(DisplayMode, DisplayMode.layer);

/** The display mode; `'browser'` during SSR and until known. */
export const useDisplayMode = (): DisplayModeValue =>
  useSubscriptionRef(useDisplayModeService()?.mode, 'browser');
