import { plugin as pluginFor } from '@kestack/web-platform/plugins';
import type { Effect } from 'effect';
import { Context, Layer } from 'effect';
import { PLUGIN_NAME, type LocalPagesPlugin } from '../contract/index.ts';
import { bridge } from './bridge.ts';
import type { LocalPagesSupport } from './support.ts';

const plugin = (): LocalPagesPlugin =>
  pluginFor<LocalPagesPlugin>(PLUGIN_NAME, {
    web: () =>
      import('./browser/index.ts').then((page) => new page.LocalPagesWeb()),
  });

export class LocalPages extends Context.Service<
  LocalPages,
  {
    readonly support: Effect.Effect<LocalPagesSupport>;
  }
>()('@kestack/plugin-local-pages/LocalPages') {
  static readonly layer: Layer.Layer<LocalPages> = Layer.sync(LocalPages, () =>
    bridge(plugin()),
  );
}
