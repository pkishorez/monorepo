import type { PluginListenerHandle } from '@capacitor/core';

export interface Received {
  readonly id: string;
  readonly text: string;
  readonly at: number;
}

export interface ShareTargetPlugin {
  waiting(): Promise<{ shares: Received[] }>;
  taken(options: { id: string }): Promise<void>;
  addListener(
    eventName: 'received',
    listener: (share: Received) => void,
  ): Promise<PluginListenerHandle>;
}

export const PLUGIN_NAME = 'ShareTarget';
