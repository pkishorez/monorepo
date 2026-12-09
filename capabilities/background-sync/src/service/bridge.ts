import { plugin } from '@kestack/web-platform/capabilities';
import { PLUGIN_NAME, type BackgroundSyncPlugin } from '../plugin/index.ts';

/**
 * The raw plugin for where the page runs: native code in an iOS or Android
 * app, the desktop shell's main process when it runs one, and the web one
 * (loaded only then) everywhere else.
 */
export const nativePlugin = (): BackgroundSyncPlugin =>
  plugin<BackgroundSyncPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then(
        ({ BackgroundSyncWeb }) => new BackgroundSyncWeb(),
      ),
  });
