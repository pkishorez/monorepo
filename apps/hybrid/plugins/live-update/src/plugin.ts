/*
 * The plugin the Android app's native code answers, in android/. Nothing
 * answers it anywhere else: a browser, the iOS app and the desktop app
 * have no version, and the service says so.
 */

/** A countdown: what it is for, and when it ends, in ms since the epoch. */
export interface Timer {
  readonly title: string;
  readonly endsAt: number;
}

/** Whether Hybrid may post notifications: yes, not asked yet, or no. */
export type Permission = 'granted' | 'prompt' | 'denied';

export interface LiveUpdatePlugin {
  support(): Promise<{ permission: Permission }>;
  /** Shows Android's prompt, when it still can, and answers what the person chose. */
  requestPermission(): Promise<{ permission: Permission }>;
  /** Shows the timer as an ongoing notification, in place of any shown already. */
  start(timer: Timer): Promise<void>;
  /** Takes it away. */
  end(): Promise<void>;
}

export const PLUGIN_NAME = 'LiveUpdate';
