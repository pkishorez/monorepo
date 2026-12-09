import type { Platform } from '@kestack/web-platform/capabilities';
import { Schema } from 'effect';

/*
 * What the outbox can do where the page runs. Every method works
 * everywhere, and every job is kept until sent; what differs is whether
 * jobs are sent once the app is closed. Plain data, so a page can keep it
 * in its Model.
 */

export const SyncSupport = Schema.TaggedUnion({
  /** Jobs are sent after the app is closed, by `via`. */
  Background: {
    via: Schema.Literals(['BackgroundSync', 'URLSession', 'WorkManager']),
  },
  /**
   * Jobs are sent only while the app is open, and the rest the next time
   * it opens. `BrowserLacksBackgroundSync`: a browser without Background
   * Sync (Safari, Firefox). `DesktopApp`: the desktop app, whose outbox
   * runs in its page. `AppLacksPlugin`: an app built without the native
   * plugin.
   */
  WhileOpen: {
    reason: Schema.Literals([
      'BrowserLacksBackgroundSync',
      'DesktopApp',
      'AppLacksPlugin',
    ]),
  },
});
export type SyncSupport = typeof SyncSupport.Type;

const VIA = {
  web: 'BackgroundSync',
  ios: 'URLSession',
  android: 'WorkManager',
  desktop: 'BackgroundSync',
} as const;

const NOT_IN_BACKGROUND = {
  web: 'BrowserLacksBackgroundSync',
  ios: 'AppLacksPlugin',
  android: 'AppLacksPlugin',
  desktop: 'DesktopApp',
} as const;

/** The support for the plugin's plain answer, on `on`. */
export const supportOf = (background: boolean, on: Platform): SyncSupport =>
  background
    ? { _tag: 'Background', via: VIA[on.shell] }
    : { _tag: 'WhileOpen', reason: NOT_IN_BACKGROUND[on.shell] };
