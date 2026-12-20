import type { Platform } from '@kestack/web-platform/plugins';
import { Schema } from 'effect';

export const DownloadSupport = Schema.TaggedUnion({
  Background: {
    via: Schema.Literals([
      'BackgroundFetch',
      'URLSession',
      'DownloadManager',
      'DesktopApp',
    ]),
  },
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

export const supportOf = (background: boolean, on: Platform): DownloadSupport =>
  background
    ? { _tag: 'Background', via: VIA[on.shell] }
    : { _tag: 'WhileOpen', reason: NOT_IN_BACKGROUND[on.shell] };
