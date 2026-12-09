/**
 * The raw plugin, in the shape of Capacitor's own LocalNotifications
 * plugin (`@capacitor/local-notifications`), whose iOS and Android code is
 * the native version: the app adds that package and `cap sync` builds it
 * in. The web version here answers the same contract with the browser's
 * Notification API; the desktop app runs it too, and Electron shows each
 * as the system's own. App code never sees it; the service wraps it.
 */

export type PermissionState =
  | 'prompt'
  | 'prompt-with-rationale'
  | 'granted'
  | 'denied';

export interface Permissions {
  readonly display: PermissionState;
}

export interface LocalNotification {
  /** A 32-bit integer, unique among the app's notifications. */
  readonly id: number;
  readonly title: string;
  readonly body: string;
  /** When to show it; at once when absent. */
  readonly schedule?: { readonly at: Date; readonly allowWhileIdle?: boolean };
}

export interface PendingNotification {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly schedule?: { readonly at?: Date | string };
}

/** The plugin's methods, as `registerPlugin('LocalNotifications')` returns them. */
export interface LocalNotificationsPlugin {
  checkPermissions(): Promise<Permissions>;
  requestPermissions(): Promise<Permissions>;
  schedule(options: {
    notifications: LocalNotification[];
  }): Promise<{ notifications: { id: number }[] }>;
  getPending(): Promise<{ notifications: PendingNotification[] }>;
  cancel(options: { notifications: { id: number }[] }): Promise<void>;
}

/** The Capacitor plugin name: `@capacitor/local-notifications`'s, so its native code answers. */
export const PLUGIN_NAME = 'LocalNotifications';
