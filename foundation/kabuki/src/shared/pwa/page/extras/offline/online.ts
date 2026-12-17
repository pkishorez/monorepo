import { Context, Effect, Layer, SubscriptionRef } from 'effect';
import { isBrowser, lazyService, listen } from '../../status/index.ts';

/** `navigator.onLine`: false means surely offline; true only means a network exists. */
export class Online extends Context.Service<
  Online,
  { readonly online: SubscriptionRef.SubscriptionRef<boolean> }
>()('@kestack/kabuki/pwa/Online') {
  static readonly layer: Layer.Layer<Online> = Layer.effect(
    this,
    Effect.gen(function* () {
      const online = yield* SubscriptionRef.make(
        isBrowser() ? navigator.onLine : true,
      );
      if (isBrowser()) {
        const set = (value: boolean) => () =>
          Effect.runSync(SubscriptionRef.set(online, value));
        yield* listen(window, 'online', set(true));
        yield* listen(window, 'offline', set(false));
      }
      return { online };
    }),
  );
}

export const online = lazyService(Online, Online.layer);
