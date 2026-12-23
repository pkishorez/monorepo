import { nativePlugin, platform } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option } from 'effect';
import { PLUGIN_NAME, type DownloadsPlugin } from '../contract/index.ts';
import type { DownloadsService } from './downloads.ts';
import { downloadsOver } from './over-plugin.ts';

const inBrowser = () => {
  const { _tag } = platform();
  return _tag === 'Browser' || _tag === 'Pwa';
};

const here: Effect.Effect<DownloadsService> = Effect.suspend(() =>
  Option.match(nativePlugin<DownloadsPlugin>(PLUGIN_NAME), {
    onNone: () =>
      Effect.map(
        Effect.promise(() => import('./browser/index.ts')),
        ({ downloadsInPage, thisPage }) => {
          const inPage = downloadsInPage(thisPage());
          return downloadsOver(
            inPage,
            {
              _tag: 'WhileOpen',
              reason: inBrowser() ? 'Browser' : 'AppLacksPlugin',
            },
            (id) => inPage.file({ id }),
          );
        },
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
