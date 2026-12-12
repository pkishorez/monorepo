import { WebPlugin } from '@capacitor/core';
import type {
  LocalNotification,
  LocalNotificationsPlugin,
  Permissions,
} from '../../contract/index.ts';

export const canNotify = (): boolean =>
  typeof globalThis.Notification === 'function';

const stateOf = (permission: NotificationPermission): Permissions => ({
  display: permission === 'default' ? 'prompt' : permission,
});

const show = async (
  notification: LocalNotification,
  onClick: (extra: LocalNotification['extra']) => void,
) => {
  const { title, body, extra } = notification;
  try {
    const shown = new Notification(title, { body });
    shown.onclick = () => {
      if (typeof window !== 'undefined') window.focus();
      onClick(extra);
    };
  } catch (error) {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker === undefined) throw error;
    await worker.showNotification(title, { body, data: extra?.data });
  }
};

export class LocalNotificationsWeb
  extends WebPlugin
  implements LocalNotificationsPlugin
{
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  async checkPermissions(): Promise<Permissions> {
    return stateOf(Notification.permission);
  }

  async requestPermissions(): Promise<Permissions> {
    return stateOf(await Notification.requestPermission());
  }

  async schedule({
    notifications,
  }: {
    notifications: LocalNotification[];
  }): Promise<{ notifications: { id: number }[] }> {
    const dispatchTap = (extra: LocalNotification['extra']) => {
      this.notifyListeners('localNotificationActionPerformed', {
        notification: { extra },
      });
    };
    for (const notification of notifications) {
      const at = notification.schedule?.at;
      if (at === undefined) await show(notification, dispatchTap);
      else
        this.timers.set(
          notification.id,
          setTimeout(
            () => void show(notification, dispatchTap),
            Math.max(0, at.getTime() - Date.now()),
          ),
        );
    }
    return { notifications: notifications.map(({ id }) => ({ id })) };
  }

  async getPending() {
    return { notifications: [] };
  }

  async cancel({ notifications }: { notifications: { id: number }[] }) {
    for (const { id } of notifications) {
      clearTimeout(this.timers.get(id));
      this.timers.delete(id);
    }
  }
}
