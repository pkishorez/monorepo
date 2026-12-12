import { plugin } from '@kestack/web-platform/plugins';
import { PLUGIN_NAME, type BackgroundSyncPlugin } from '../contract/index.ts';

export const nativePlugin = (): BackgroundSyncPlugin =>
  plugin<BackgroundSyncPlugin>(PLUGIN_NAME, {
    web: () =>
      import('./browser/index.ts').then(
        ({ BackgroundSyncWeb }) => new BackgroundSyncWeb(),
      ),
  });
