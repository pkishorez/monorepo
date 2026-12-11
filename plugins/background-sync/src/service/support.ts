import type { Platform } from '@kestack/web-platform/plugins';
import { Schema } from 'effect';

export const SyncSupport = Schema.TaggedUnion({
  Background: {
    via: Schema.Literals(['BackgroundSync', 'URLSession', 'WorkManager']),
  },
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

export const supportOf = (background: boolean, on: Platform): SyncSupport =>
  background
    ? { _tag: 'Background', via: VIA[on.shell] }
    : { _tag: 'WhileOpen', reason: NOT_IN_BACKGROUND[on.shell] };
