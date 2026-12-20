import {
  nativePlugin,
  platform as here,
  type Platform,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Option } from 'effect';
import { PLUGIN_NAME, type HapticsPlugin } from '../contract/index.ts';
import { TABLE, buzzesOf, type Pattern } from './patterns.ts';

export interface HapticsAvailable {
  readonly _tag: 'Available';
  readonly play: (pattern: Pattern) => Effect.Effect<void>;
}

export type HapticsReason =
  | 'AppLacksPlugin'
  | 'IphoneBrowser'
  | 'NothingToFeel'
  | 'BrowserCannotVibrate';

export interface HapticsUnavailable {
  readonly _tag: 'Unavailable';
  readonly reason: HapticsReason;
}

export type HapticsService = HapticsAvailable | HapticsUnavailable;

interface Here {
  readonly on: Platform;
  readonly native: Option.Option<HapticsPlugin>;
  readonly vibrate: ((ms: number[]) => void) | null;
}

const unavailable = (reason: HapticsReason): HapticsUnavailable => ({
  _tag: 'Unavailable',
  reason,
});

const available = (
  play: (pattern: Pattern) => Effect.Effect<void>,
): HapticsAvailable => ({ _tag: 'Available', play });

export const hapticsAt = ({ on, native, vibrate }: Here): HapticsService => {
  if (on._tag === 'IosApp' || on._tag === 'AndroidApp')
    return Option.match(native, {
      onNone: () => unavailable('AppLacksPlugin'),
      onSome: (plugin) =>
        available((pattern) =>
          Effect.tryPromise(() => plugin.play({ taps: TABLE[pattern] })).pipe(
            Effect.ignore,
          ),
        ),
    });
  if (on._tag === 'DesktopApp') return unavailable('NothingToFeel');
  if (on.device === 'iphone') return unavailable('IphoneBrowser');
  if (on.device !== 'android') return unavailable('NothingToFeel');
  if (vibrate === null) return unavailable('BrowserCannotVibrate');
  return available((pattern) =>
    Effect.sync(() => vibrate(buzzesOf(TABLE[pattern]))).pipe(Effect.ignore),
  );
};

const browserVibrate = () =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
    ? (ms: number[]) => void navigator.vibrate(ms)
    : null;

export class Haptics extends Context.Service<Haptics, HapticsService>()(
  '@kestack/plugin-haptics/Haptics',
) {
  static readonly layer: Layer.Layer<Haptics> = Layer.sync(Haptics, () =>
    hapticsAt({
      on: here(),
      native: nativePlugin<HapticsPlugin>(PLUGIN_NAME),
      vibrate: browserVibrate(),
    }),
  );
}
