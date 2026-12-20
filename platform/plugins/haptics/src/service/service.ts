import { registerPlugin } from '@capacitor/core';
import {
  hasNativeVersion,
  platform as here,
  type Platform,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer } from 'effect';
import { PLUGIN_NAME, type HapticsPlugin } from '../contract/index.ts';
import { GAP_MS, TABLE, buzzesOf, type Pattern } from './patterns.ts';

export type Player =
  | { readonly _tag: 'Native'; readonly plugin: HapticsPlugin }
  | { readonly _tag: 'Vibrate'; readonly vibrate: (ms: number[]) => void }
  | { readonly _tag: 'None' };

interface Here {
  readonly on: Platform;
  readonly native: boolean;
  readonly vibrate: ((ms: number[]) => void) | null;
}

export const playerAt = (
  { on, native, vibrate }: Here,
  plugin: () => HapticsPlugin,
): Player => {
  if (on._tag === 'IosApp' || on._tag === 'AndroidApp')
    return native ? { _tag: 'Native', plugin: plugin() } : { _tag: 'None' };
  if (
    (on._tag === 'Browser' || on._tag === 'Pwa') &&
    on.device === 'android' &&
    vibrate !== null
  )
    return { _tag: 'Vibrate', vibrate };
  return { _tag: 'None' };
};

export const playOn =
  (player: Player) =>
  (pattern: Pattern): Effect.Effect<void> => {
    const pulses = TABLE[pattern];
    switch (player._tag) {
      case 'None':
        return Effect.void;
      case 'Vibrate':
        return Effect.sync(() => player.vibrate(buzzesOf(pulses))).pipe(
          Effect.ignore,
        );
      case 'Native':
        return Effect.forEach(
          pulses,
          (style, index) =>
            Effect.tryPromise(() => player.plugin.impact({ style })).pipe(
              Effect.ignore,
              Effect.delay(index === 0 ? 0 : GAP_MS),
            ),
          { discard: true },
        );
    }
  };

const browserVibrate = () =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
    ? (ms: number[]) => void navigator.vibrate(ms)
    : null;

export class Haptics extends Context.Service<
  Haptics,
  {
    readonly available: boolean;
    readonly play: (pattern: Pattern) => Effect.Effect<void>;
  }
>()('@kestack/plugin-haptics/Haptics') {
  static readonly layer: Layer.Layer<Haptics> = Layer.sync(Haptics, () => {
    const player = playerAt(
      {
        on: here(),
        native: hasNativeVersion(PLUGIN_NAME),
        vibrate: browserVibrate(),
      },
      () => registerPlugin<HapticsPlugin>(PLUGIN_NAME),
    );
    return { available: player._tag !== 'None', play: playOn(player) };
  });
}
