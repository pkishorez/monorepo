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
} from '../plugin/index.ts';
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

/**
 * A call that may not be felt. A tap that does not play is nothing a page
 * can act on, so a refusal is dropped rather than failed.
 */
const felt = (call: () => Promise<void>): Effect.Effect<void> =>
  Effect.tryPromise(call).pipe(Effect.ignore);

/** Where the page is and what runs there, as the service reads them. */
export interface Here {
  readonly on: Platform;
  readonly native: boolean;
  /** Whether the browser has the Vibration API. */
  readonly vibrates: boolean;
}

/** The support union for `here`, over `plugin`. */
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
  // Desktop Chrome has `navigator.vibrate` too, with nothing to move.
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
      import('../web/page/index.ts').then((page) => new page.HapticsWeb()),
  });

const canVibrate = () =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

/** Touch feedback: taps, outcomes and ticks the person feels. */
export class Haptics extends Context.Service<
  Haptics,
  {
    /** What touch feedback can do here: `Feedback`, `VibrateOnly`, or `Unavailable` and why. */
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
