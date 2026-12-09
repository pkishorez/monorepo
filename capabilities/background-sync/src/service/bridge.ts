import { registerPlugin } from '@capacitor/core';
import { PLUGIN_NAME, type BackgroundSyncPlugin } from '../plugin/index.ts';

let plugin: BackgroundSyncPlugin | undefined;

/**
 * The raw plugin: Capacitor picks native code in an app, and loads the web one
 * in a browser. Registered once, however often the layer is built.
 */
export const nativePlugin = (): BackgroundSyncPlugin =>
  (plugin ??= registerPlugin<BackgroundSyncPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then(
        ({ BackgroundSyncWeb }) => new BackgroundSyncWeb(),
      ),
  }));
