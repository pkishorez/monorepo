import {
  hasNativeVersion,
  platform as here,
  plugin as pluginFor,
  unavailable,
  type Platform,
} from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, Queue, Stream } from 'effect';
import {
  PLUGIN_NAME,
  type LocalNotificationsPlugin,
  type PendingNotification,
} from '../plugin/index.ts';
import { toNotificationError } from './error.ts';
import type { Note, NotificationsSupport, Pending } from './support.ts';

/** A fresh 31-bit id, as Android requires of a notification's. */
const freshId = () => Math.floor(Math.random() * 2 ** 31);

const toPending = ({
  id,
  title,
  body,
  schedule,
}: PendingNotification): Pending => {
  const at =
    schedule?.at === undefined ? null : new Date(schedule.at).getTime();
  return { id, title, body, at: Number.isNaN(at) ? null : at };
};

const showWith =
  (plugin: LocalNotificationsPlugin) =>
  ({ title, body, data }: Note) =>
    Effect.tryPromise({
      try: () =>
        plugin.schedule({
          notifications: [
            {
              id: freshId(),
              title,
              body,
              ...(data === undefined ? {} : { extra: { data } }),
            },
          ],
        }),
      catch: toNotificationError,
    }).pipe(Effect.asVoid);

/** Where the page is and what runs there, as the service reads them. */
export interface Here {
  readonly on: Platform;
  readonly native: boolean;
  readonly notifies: boolean;
  /** Whether the page is a PWA opened from the home screen. */
  readonly installed: boolean;
}

/** The support union for `here`, over `plugin`, read afresh each time. */
export const supportOf = (
  plugin: LocalNotificationsPlugin,
  { on, native, notifies, installed }: Here,
): Effect.Effect<NotificationsSupport> => {
  const mobile = native && (on.shell === 'ios' || on.shell === 'android');
  if (!mobile && !notifies)
    return Effect.succeed(
      unavailable(
        on.shell === 'ios' || on.shell === 'android'
          ? 'AppLacksPlugin'
          : on.os === 'ios' && !installed
            ? 'InstallFirst'
            : 'BrowserLacksNotifications',
        on,
      ),
    );
  const granted = (): NotificationsSupport =>
    mobile
      ? {
          _tag: 'Ready',
          show: showWith(plugin),
          schedule: ({ title, body }, at) => {
            const id = freshId();
            return Effect.tryPromise({
              try: () =>
                plugin.schedule({
                  notifications: [
                    { id, title, body, schedule: { at, allowWhileIdle: true } },
                  ],
                }),
              catch: toNotificationError,
            }).pipe(Effect.as(id));
          },
          pending: Effect.tryPromise(() => plugin.getPending()).pipe(
            Effect.map(({ notifications }) => notifications.map(toPending)),
            Effect.orElseSucceed(() => []),
          ),
          cancel: (id) =>
            Effect.tryPromise(() =>
              plugin.cancel({ notifications: [{ id }] }),
            ).pipe(Effect.ignore),
          tapped: Stream.callback<string>((queue) =>
            Effect.acquireRelease(
              Effect.promise(() =>
                plugin.addListener(
                  'localNotificationActionPerformed',
                  ({ notification }) => {
                    const data = notification.extra?.data;
                    if (data !== undefined) Queue.offerUnsafe(queue, data);
                  },
                ),
              ),
              (handle) => Effect.promise(() => handle.remove()),
            ),
          ),
        }
      : {
          _tag: 'ShowOnly',
          via: on.shell === 'desktop' ? 'DesktopApp' : 'Browser',
          show: showWith(plugin),
        };
  const read = (
    asked: () => Promise<{ display: string }>,
  ): Effect.Effect<NotificationsSupport> =>
    Effect.tryPromise(asked).pipe(
      Effect.map(({ display }): NotificationsSupport => {
        if (display === 'granted') return granted();
        if (display === 'denied') return { _tag: 'Denied' };
        return {
          _tag: 'NeedsPermission',
          request: read(() => plugin.requestPermissions()),
        };
      }),
      Effect.orElseSucceed(() => unavailable('BrowserLacksNotifications', on)),
    );
  return read(() => plugin.checkPermissions());
};

const plugin = (): LocalNotificationsPlugin =>
  pluginFor<LocalNotificationsPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then(
        (page) => new page.LocalNotificationsWeb(),
      ),
  });

const installed = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { readonly standalone?: boolean }).standalone === true);

/** Notifications from the app: now everywhere they exist, and for later in the apps. */
export class Notifications extends Context.Service<
  Notifications,
  {
    /** What notifications can do here: `Ready`, `ShowOnly`, `NeedsPermission`, `Denied`, or `Unavailable` and why. Read afresh each time. */
    readonly support: Effect.Effect<NotificationsSupport>;
  }
>()('@kestack/plugin-notifications/Notifications') {
  static readonly layer: Layer.Layer<Notifications> = Layer.sync(
    Notifications,
    () => ({
      support: Effect.suspend(() =>
        supportOf(plugin(), {
          on: here(),
          native: hasNativeVersion(PLUGIN_NAME),
          notifies: typeof globalThis.Notification === 'function',
          installed: installed(),
        }),
      ),
    }),
  );
}
