import type { Effect } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';

export type Impact = 'light' | 'medium' | 'heavy';

export type Outcome = 'success' | 'warning' | 'error';

export interface Feedback {
  readonly _tag: 'Feedback';
  readonly via: 'TapticEngine' | 'Vibrator';
  readonly impact: (style: Impact) => Effect.Effect<void>;
  readonly notification: (outcome: Outcome) => Effect.Effect<void>;
  readonly selection: Effect.Effect<void>;
}

export interface VibrateOnly {
  readonly _tag: 'VibrateOnly';
  readonly vibrate: (milliseconds: number) => Effect.Effect<void>;
}

export type NoHaptics = Unavailable<
  'BrowserLacksVibration' | 'DesktopHasNoHaptics' | 'AppLacksPlugin'
>;

export type HapticsSupport = Feedback | VibrateOnly | NoHaptics;
