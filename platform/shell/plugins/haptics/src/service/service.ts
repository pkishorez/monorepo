import {
  hasNativeVersion,
  platform as here,
  plugin as pluginFor,
  unavailable,
  type Platform,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer } from 'effect';
import {
  PLUGIN_NAME,
  type HapticsPlugin,
  type ImpactStyle,
  type NotificationType,
} from '../contract/index.ts';
import type { HapticsSupport, Impact, Outcome } from './support.ts';

const IMPACT: Record<Impact, ImpactStyle> = {
  light: 'LIGHT',
  medium: 'MEDIUM',
  heavy: 'HEAVY',
};

const OUTCOME: Record<Outcome, NotificationType> = {
  success: 'SUCCESS',
  warning: 'WARNING',
  error: 'ERROR',
};

const felt = (call: () => Promise<void>): Effect.Effect<void> =>
  Effect.tryPromise(call).pipe(Effect.ignore);

export interface Here {
  readonly on: Platform;
  readonly native: boolean;
  readonly vibrates: boolean;
}

export const supportOf = (
  plugin: HapticsPlugin,
  { on, native, vibrates }: Here,
): HapticsSupport => {
  if (native && (on.shell === 'ios' || on.shell === 'android'))
    return {
      _tag: 'Feedback',
      via: on.shell === 'ios' ? 'TapticEngine' : 'Vibrator',
      impact: (style) => felt(() => plugin.impact({ style: IMPACT[style] })),
      notification: (outcome) =>
        felt(() => plugin.notification({ type: OUTCOME[outcome] })),
      selection: felt(async () => {
        await plugin.selectionStart();
        await plugin.selectionChanged();
        await plugin.selectionEnd();
      }),
    };
  if (vibrates && on.shell === 'web' && on.os === 'android')
    return {
      _tag: 'VibrateOnly',
      vibrate: (milliseconds) =>
        felt(() => plugin.vibrate({ duration: milliseconds })),
    };
  return unavailable(
    on.shell === 'web'
      ? 'BrowserLacksVibration'
      : on.shell === 'desktop'
        ? 'DesktopHasNoHaptics'
        : 'AppLacksPlugin',
    on,
  );
};

const plugin = (): HapticsPlugin =>
  pluginFor<HapticsPlugin>(PLUGIN_NAME, {
    web: () =>
      import('./browser/index.ts').then((page) => new page.HapticsWeb()),
  });

const canVibrate = () =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export class Haptics extends Context.Service<
  Haptics,
  {
    readonly support: Effect.Effect<HapticsSupport>;
  }
>()('@kestack/plugin-haptics/Haptics') {
  static readonly layer: Layer.Layer<Haptics> = Layer.sync(Haptics, () => ({
    support: Effect.sync(() =>
      supportOf(plugin(), {
        on: here(),
        native: hasNativeVersion(PLUGIN_NAME),
        vibrates: canVibrate(),
      }),
    ),
  }));
}
