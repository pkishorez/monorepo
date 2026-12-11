import type { Effect } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';

export type Impact = 'light' | 'medium' | 'heavy';

export type Outcome = 'success' | 'warning' | 'error';

/** The device's own haptics: the Taptic Engine on iOS, the vibrator's effects on Android. */
export interface Feedback {
  readonly _tag: 'Feedback';
  readonly via: 'TapticEngine' | 'Vibrator';
  /** A tap, as when something lands or snaps into place. */
  readonly impact: (style: Impact) => Effect.Effect<void>;
  /** How an action ended: a success, a warning or an error. */
  readonly notification: (outcome: Outcome) => Effect.Effect<void>;
  /** The tick of a picker moving from one value to the next. */
  readonly selection: Effect.Effect<void>;
}

/** Only a plain buzz of a length, as Android's browsers can. */
export interface VibrateOnly {
  readonly _tag: 'VibrateOnly';
  readonly vibrate: (milliseconds: number) => Effect.Effect<void>;
}

/**
 * Why there is no feedback to feel. `BrowserLacksVibration`: a browser
 * that cannot vibrate the device, as on iOS and every desktop.
 * `DesktopHasNoHaptics`: the desktop app. `AppLacksPlugin`: an app built
 * without `@capacitor/haptics`.
 */
export type NoHaptics = Unavailable<
  'BrowserLacksVibration' | 'DesktopHasNoHaptics' | 'AppLacksPlugin'
>;

/** What touch feedback can do where the page runs. */
export type HapticsSupport = Feedback | VibrateOnly | NoHaptics;
