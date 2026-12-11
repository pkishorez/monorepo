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

const show = async ({ title, body }: LocalNotification) => {
  try {
    new Notification(title, { body });
  } catch (error) {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker === undefined) throw error;
    await worker.showNotification(title, { body });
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
    for (const notification of notifications) {
      const at = notification.schedule?.at;
      if (at === undefined) await show(notification);
      else
        this.timers.set(
          notification.id,
          setTimeout(
            () => void show(notification),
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
