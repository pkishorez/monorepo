/**
 * The raw Capacitor plugin: what the iOS and Android code answer, in plain
 * JSON. App code never sees it; the service wraps it.
 */
import type { PluginListenerHandle } from '@capacitor/core';

/** What another app shared: its text, kept until the app says it took it. */
export interface Received {
  /** Made by the native code when the share arrived; unique. */
  readonly id: string;
  /** The shared text as the other app gave it: a link, or words with a link in them. */
  readonly text: string;
  /** Milliseconds since 1970, when it arrived. */
  readonly at: number;
}

export interface ShareTargetPlugin {
  /** Every share not yet taken, oldest first. */
  waiting(): Promise<{ shares: Received[] }>;
  /** Forgets one share for good. An unknown id is not an error. */
  taken(options: { id: string }): Promise<void>;
  addListener(
    eventName: 'received',
    listener: (share: Received) => void,
  ): Promise<PluginListenerHandle>;
}

export const PLUGIN_NAME = 'ShareTarget';
