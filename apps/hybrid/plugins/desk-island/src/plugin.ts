/*
 * The plugin the desktop shell's main process runs, as the page calls it.
 * Nothing answers it anywhere else: a browser, the iOS app and the
 * Android app have no version, and the service says so.
 */

/** A countdown: what it is for, and when it ends, in ms since the epoch. */
export interface Timer {
  readonly title: string;
  readonly endsAt: number;
}

export interface DeskIslandPlugin {
  /** Shows the island counting down to `endsAt`, in place of any shown already. */
  start(timer: Timer): Promise<void>;
  /** Takes the island away. */
  end(): Promise<void>;
}

export const PLUGIN_NAME = 'DeskIsland';
