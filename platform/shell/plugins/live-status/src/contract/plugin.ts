import type { PluginListenerHandle } from '@capacitor/core';

export const PLUGIN_NAME = 'LiveStatus';

export type LiveStatusState = 'active' | 'paused' | 'done' | 'failed';

export type LiveStatusIcon =
  | 'download'
  | 'sync'
  | 'activity'
  | 'timer'
  | 'check'
  | 'alert';

export type LiveStatusThemeName =
  | 'light'
  | 'dark'
  | 'paper'
  | 'midnight'
  | 'forest';

export interface LiveStatusTheme {
  readonly name: LiveStatusThemeName;
  readonly scheme: 'light' | 'dark';
  readonly accent: string;
  readonly lockBackground: string;
  readonly lockForeground: string;
  readonly lockMuted: string;
  readonly lockSurface: string;
  readonly islandAccent: string;
}

export type LiveStatusUnit = 'bytes' | 'items' | 'percent';

export interface LiveStatusListItem {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly progress?: number | null;
}

export type LiveStatusBody =
  | {
      readonly kind: 'progress';
      readonly current: number;
      readonly total: number | null;
      readonly unit?: LiveStatusUnit;
    }
  | {
      readonly kind: 'status';
      readonly badge: string;
      readonly lines?: ReadonlyArray<string>;
    }
  | {
      readonly kind: 'timer';
      readonly mode: 'countdown' | 'elapsed';
      readonly at: number;
    }
  | {
      readonly kind: 'list';
      readonly items: ReadonlyArray<LiveStatusListItem>;
    };

export interface LiveStatusInput {
  readonly id: string;
  readonly group?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly icon?: LiveStatusIcon;
  readonly state: LiveStatusState;
  readonly body: LiveStatusBody;
  readonly deepLink?: string;
}

export interface LiveStatusEntry {
  readonly id: string;
  readonly group: string | null;
  readonly title: string;
  readonly subtitle: string | null;
  readonly icon: LiveStatusIcon;
  readonly state: LiveStatusState;
  readonly body: LiveStatusBody;
  readonly deepLink: string | null;
  readonly updatedAt: number;
}

export interface LiveStatusEndOptions {
  readonly id: string;
  readonly title?: string;
  readonly subtitle?: string;
  readonly state?: 'done' | 'failed';
  readonly dismissAfterMs?: number;
}

export interface RawSupport {
  readonly surface:
    | 'live-activity'
    | 'android-live-update'
    | 'android-ongoing'
    | 'desk-island'
    | 'in-app'
    | 'local-notification';
  readonly permission: 'granted' | 'prompt' | 'denied';
  readonly fallbackReason?: 'IosTooOld' | 'ActivitiesTurnedOff';
}

export type Reason = 'Denied' | 'Failed';

export interface LiveStatusPlugin {
  support(): Promise<RawSupport>;
  requestPermission(): Promise<RawSupport>;
  setTheme(theme: LiveStatusTheme): Promise<void>;
  upsert(input: LiveStatusInput): Promise<LiveStatusEntry>;
  end(options: LiveStatusEndOptions): Promise<void>;
  list(): Promise<{ entries: LiveStatusEntry[] }>;
  addListener(
    eventName: 'change',
    listener: (event: { entries: LiveStatusEntry[] }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'open',
    listener: (event: { deepLink: string }) => void,
  ): Promise<PluginListenerHandle>;
}

export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}
