import { pwaClient, pwaVersion } from '@kestack/kabuki/pwa';
import { nativePlugin, platform } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option } from 'effect';
import { PLUGIN_NAME, type WebUpdatePlugin } from '../contract/index.ts';
import { webUpdateOverNative } from './native.ts';
import type { WebUpdateService } from './updates.ts';
import { webUpdateOverPwa } from './web.ts';

const inBrowser = () => {
  const { _tag } = platform();
  return _tag === 'Browser' || _tag === 'Pwa';
};

const here: Effect.Effect<WebUpdateService> = Effect.suspend(() =>
  inBrowser()
    ? Effect.flatMap(pwaClient, (pwa) =>
        webUpdateOverPwa(pwa, pwaVersion().buildId ?? 'development'),
      )
    : Effect.succeed(
        Option.match(nativePlugin<WebUpdatePlugin>(PLUGIN_NAME), {
          onNone: () => ({
            _tag: 'Unavailable' as const,
            reason: 'AppLacksPlugin' as const,
          }),
          onSome: webUpdateOverNative,
        }),
      ),
);

export class WebUpdate extends Context.Service<WebUpdate, WebUpdateService>()(
  '@kestack/plugin-web-update/WebUpdate',
) {
  static readonly layer: Layer.Layer<WebUpdate> = Layer.effect(WebUpdate, here);
}
