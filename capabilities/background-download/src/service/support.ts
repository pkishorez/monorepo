import type { Platform } from '@kestack/web-platform/capabilities';
import { Schema } from 'effect';

/*
 * What downloads can do where the page runs. Every method works
 * everywhere; what differs is whether a download goes on once the app is
 * closed. Plain data, so a page can keep it in its Model.
 */

export const DownloadSupport = Schema.TaggedUnion({
  /** Downloads go on after the app is closed, by `via`. */
  Background: {
    via: Schema.Literals([
      'BackgroundFetch',
      'URLSession',
      'DownloadManager',
      'DesktopApp',
    ]),
  },
  /**
   * Downloads run only while the app is open, and carry on when it opens
   * again. `BrowserLacksBackgroundFetch`: a browser without Background
   * Fetch (Safari, Firefox). `AppQuitsOnClose`: a desktop app on Windows
   * or Linux, which quits with its last window. `AppLacksPlugin`: an app
   * built without the native plugin.
   */
  WhileOpen: {
    reason: Schema.Literals([
      'BrowserLacksBackgroundFetch',
      'AppQuitsOnClose',
      'AppLacksPlugin',
    ]),
  },
});
export type DownloadSupport = typeof DownloadSupport.Type;

const VIA = {
  web: 'BackgroundFetch',
  ios: 'URLSession',
  android: 'DownloadManager',
  desktop: 'DesktopApp',
} as const;

const NOT_IN_BACKGROUND = {
  web: 'BrowserLacksBackgroundFetch',
  ios: 'AppLacksPlugin',
  android: 'AppLacksPlugin',
  desktop: 'AppQuitsOnClose',
} as const;

/** The support for the plugin's plain answer, on `on`. */
export const supportOf = (background: boolean, on: Platform): DownloadSupport =>
  background
    ? { _tag: 'Background', via: VIA[on.shell] }
    : { _tag: 'WhileOpen', reason: NOT_IN_BACKGROUND[on.shell] };
