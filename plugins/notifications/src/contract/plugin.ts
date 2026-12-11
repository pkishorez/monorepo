export type PermissionState =
  | 'prompt'
  | 'prompt-with-rationale'
  | 'granted'
  | 'denied';

export interface Permissions {
  readonly display: PermissionState;
}

export interface LocalNotification {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly extra?: { readonly data?: string };
  readonly schedule?: { readonly at: Date; readonly allowWhileIdle?: boolean };
}

export interface PendingNotification {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly schedule?: { readonly at?: Date | string };
}

export interface LocalNotificationsPlugin {
  checkPermissions(): Promise<Permissions>;
  requestPermissions(): Promise<Permissions>;
  schedule(options: {
    notifications: LocalNotification[];
  }): Promise<{ notifications: { id: number }[] }>;
  getPending(): Promise<{ notifications: PendingNotification[] }>;
  cancel(options: { notifications: { id: number }[] }): Promise<void>;
  addListener(
    eventName: 'localNotificationActionPerformed',
    listener: (action: {
      readonly notification: { readonly extra?: { readonly data?: string } };
    }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

export const PLUGIN_NAME = 'LocalNotifications';
