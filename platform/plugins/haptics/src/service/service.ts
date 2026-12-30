import {
  nativePlugin,
  platform as here,
  type Platform,
} from '@kestack/web-platform/plugins';
import {
  onHaptic,
  type HapticName,
} from '@kestack/web-platform/ui/foundations';
import { Context, Effect, FiberSet, Layer, Option } from 'effect';
import { PLUGIN_NAME, type HapticsPlugin } from '../contract/index.ts';
import {
  HAPTICS,
  buzzesFor,
  withinReach,
  type Haptic,
  type NamedHaptics,
} from './haptics.ts';

export type HapticsReason =
  | 'AppLacksPlugin'
  | 'IphoneBrowser'
  | 'NothingToFeel'
  | 'BrowserCannotVibrate';

export type HapticsSupport =
  | { readonly _tag: 'Available' }
  | { readonly _tag: 'Unavailable'; readonly reason: HapticsReason };

export interface HapticsService {
  readonly support: HapticsSupport;
  readonly play: (haptic: HapticName | Haptic) => Effect.Effect<void>;
}

export interface HapticsOptions<R = never> extends Partial<NamedHaptics> {
  readonly isOn?: Effect.Effect<boolean, never, R>;
}

interface Here {
  readonly on: Platform;
  readonly native: Option.Option<HapticsPlugin>;
  readonly vibrate: ((ms: number[]) => void) | null;
}

interface Player {
  readonly support: HapticsSupport;
  readonly start: (haptic: Haptic) => Effect.Effect<void>;
}

const playing = (start: Player['start']): Player => ({
  support: { _tag: 'Available' },
  start,
});

const silent = (reason: HapticsReason): Player => ({
  support: { _tag: 'Unavailable', reason },
  start: () => Effect.void,
});

const playerAt = ({ on, native, vibrate }: Here): Player => {
  if (on._tag === 'IosApp' || on._tag === 'AndroidApp')
    return Option.match(native, {
      onNone: () => silent('AppLacksPlugin'),
      onSome: (plugin) =>
        playing((haptic) =>
          Effect.ignore(
            Effect.tryPromise(() =>
              plugin.play({
                taps: haptic.map(({ at, strength, crispness }) => ({
                  at,
                  intensity: strength,
                  sharpness: crispness,
                })),
              }),
            ),
          ),
        ),
    });
  if (on._tag === 'DesktopApp') return silent('NothingToFeel');
  if (on.device === 'iphone') return silent('IphoneBrowser');
  if (on.device !== 'android') return silent('NothingToFeel');
  if (vibrate === null) return silent('BrowserCannotVibrate');
  return playing((haptic) =>
    Effect.ignore(Effect.try(() => vibrate(buzzesFor(haptic)))),
  );
};

const browserVibrate = () =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
    ? (ms: number[]) => void navigator.vibrate(ms)
    : null;

export const makeHaptics = <R = never>(
  at: Here,
  { isOn = Effect.succeed(true), ...own }: HapticsOptions<R> = {},
) =>
  Effect.gen(function* () {
    const { support, start } = playerAt(at);
    const named = { ...HAPTICS, ...own };
    const context = yield* Effect.context<R>();
    const play: HapticsService['play'] = (haptic) => {
      const taps = withinReach(
        typeof haptic === 'string' ? named[haptic] : haptic,
      );
      return support._tag === 'Unavailable' || taps.length === 0
        ? Effect.void
        : Effect.asVoid(
            Effect.when(start(taps), Effect.provideContext(isOn, context)),
          );
    };
    const run = yield* FiberSet.makeRuntime();
    yield* Effect.acquireRelease(
      Effect.sync(() => onHaptic((name) => void run(play(name)))),
      (stop) => Effect.sync(stop),
    );
    return { support, play };
  });

export class Haptics extends Context.Service<Haptics, HapticsService>()(
  '@kestack/plugin-haptics/Haptics',
) {
  static readonly layerWith = <R = never>(
    options: HapticsOptions<R>,
  ): Layer.Layer<Haptics, never, R> =>
    Layer.effect(
      Haptics,
      Effect.suspend(() =>
        makeHaptics(
          {
            on: here(),
            native: nativePlugin<HapticsPlugin>(PLUGIN_NAME),
            vibrate: browserVibrate(),
          },
          options,
        ),
      ),
    );
  static readonly layer: Layer.Layer<Haptics> = Haptics.layerWith({});
}
