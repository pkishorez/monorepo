import type { Platform } from '@kestack/web-platform/plugins';
import { type Effect, Schema } from 'effect';
import type { RawSupport } from '../contract/index.ts';

export const LiveStatusVia = Schema.Literals([
  'LiveActivity',
  'AndroidLiveUpdate',
  'AndroidOngoing',
  'DeskIsland',
  'InApp',
]);
export type LiveStatusVia = typeof LiveStatusVia.Type;

export const FallbackReason = Schema.Literals([
  'IosTooOld',
  'ActivitiesTurnedOff',
  'NotificationsDenied',
]);
export type FallbackReason = typeof FallbackReason.Type;

export type LiveStatusSupport =
  | {
      readonly _tag: 'Live';
      readonly via: LiveStatusVia;
    }
  | {
      readonly _tag: 'Fallback';
      readonly via: 'LocalNotification' | 'InApp';
      readonly reason: FallbackReason;
    }
  | {
      readonly _tag: 'NeedsPermission';
      readonly request: Effect.Effect<LiveStatusSupport>;
    };

export const supportOf = (
  raw: RawSupport,
  on: Platform,
  request: Effect.Effect<LiveStatusSupport>,
): LiveStatusSupport => {
  if (raw.permission === 'prompt') {
    return { _tag: 'NeedsPermission', request };
  }
  if (raw.permission === 'denied') {
    return {
      _tag: 'Fallback',
      via: 'InApp',
      reason: 'NotificationsDenied',
    };
  }
  switch (raw.surface) {
    case 'live-activity':
      return { _tag: 'Live', via: 'LiveActivity' };
    case 'android-live-update':
      return { _tag: 'Live', via: 'AndroidLiveUpdate' };
    case 'android-ongoing':
      return { _tag: 'Live', via: 'AndroidOngoing' };
    case 'desk-island':
      return { _tag: 'Live', via: 'DeskIsland' };
    case 'local-notification':
      return {
        _tag: 'Fallback',
        via: 'LocalNotification',
        reason: raw.fallbackReason ?? 'ActivitiesTurnedOff',
      };
    case 'in-app':
      return {
        _tag: 'Live',
        via: on.shell === 'desktop' ? 'DeskIsland' : 'InApp',
      };
  }
};
