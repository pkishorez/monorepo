import { nativePlugin, platform } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option, type Scope } from 'effect';
import { PLUGIN_NAME, type DownloadsPlugin } from '../contract/index.ts';
import type { DownloadsService } from './downloads.ts';
import { downloadsOver } from './over-plugin.ts';

const inBrowser = () => {
  const { _tag } = platform();
  return _tag === 'Browser' || _tag === 'Pwa';
};

const here: Effect.Effect<DownloadsService, never, Scope.Scope> =
  Effect.suspend(() =>
    Option.match(nativePlugin<DownloadsPlugin>(PLUGIN_NAME), {
      onNone: () =>
        Effect.map(
          Effect.acquireRelease(
            Effect.promise(async () => {
              const { downloadsInPage, thisPage } =
                await import('./browser/index.ts');
              return downloadsInPage(thisPage());
            }),
            (inPage) => Effect.sync(inPage.close),
          ),
          (inPage) =>
            downloadsOver(
              inPage,
              {
                _tag: 'WhileOpen',
                reason: inBrowser() ? 'Browser' : 'AppLacksPlugin',
              },
              (id) => inPage.file({ id }),
            ),
        ),
      onSome: (plugin) =>
        Effect.succeed(downloadsOver(plugin, { _tag: 'Background' })),
    }),
  );

export class Downloads extends Context.Service<Downloads, DownloadsService>()(
  '@kestack/plugin-downloads/Downloads',
) {
  static readonly layer: Layer.Layer<Downloads> = Layer.effect(Downloads, here);
}
