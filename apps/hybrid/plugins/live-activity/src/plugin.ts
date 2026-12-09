/*
 * The plugin the iOS app's native code answers, in ios/Plugin. Nothing
 * answers it anywhere else: a browser, the Android app and the desktop
 * app have no version, and the service says so.
 */

/** A countdown: what it is for, and when it ends, in ms since the epoch. */
export interface Timer {
  readonly title: string;
  readonly endsAt: number;
}

export interface LiveActivityPlugin {
  /** Whether the person lets Hybrid show Live Activities, and whether iOS is too old for them. */
  support(): Promise<{ enabled: boolean; tooOld?: boolean }>;
  /** Shows the timer in the Dynamic Island and on the Lock Screen, in place of any shown already. */
  start(timer: Timer): Promise<void>;
  /** Takes it away. */
  end(): Promise<void>;
}

export const PLUGIN_NAME = 'LiveActivity';
