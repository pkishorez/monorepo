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
} from '../contract/index.ts';
import { toNotificationError } from './error.ts';
import type { Note, NotificationsSupport, Pending } from './support.ts';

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

const payloadOf = (note: Note): string | undefined =>
  note.deepLink ?? note.data;

const tappedOf = (plugin: LocalNotificationsPlugin) =>
  Stream.callback<string>((queue) =>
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
  );

const showWith = (plugin: LocalNotificationsPlugin) => (note: Note) => {
  const data = payloadOf(note);
  return Effect.tryPromise({
    try: () =>
      plugin.schedule({
        notifications: [
          {
            id: freshId(),
            title: note.title,
            body: note.body,
            ...(data === undefined ? {} : { extra: { data } }),
          },
        ],
      }),
    catch: toNotificationError,
  }).pipe(Effect.asVoid);
};

export interface Here {
  readonly on: Platform;
  readonly native: boolean;
  readonly notifies: boolean;
  readonly installed: boolean;
}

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
          schedule: (note, at) => {
            const id = freshId();
            const data = payloadOf(note);
            return Effect.tryPromise({
              try: () =>
                plugin.schedule({
                  notifications: [
                    {
                      id,
                      title: note.title,
                      body: note.body,
                      ...(data === undefined ? {} : { extra: { data } }),
                      schedule: { at, allowWhileIdle: true },
                    },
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
          tapped: tappedOf(plugin),
        }
      : {
          _tag: 'ShowOnly',
          via: on.shell === 'desktop' ? 'DesktopApp' : 'Browser',
          show: showWith(plugin),
          tapped: tappedOf(plugin),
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
      import('./browser/index.ts').then(
        (page) => new page.LocalNotificationsWeb(),
      ),
  });

const installed = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { readonly standalone?: boolean }).standalone === true);

export class Notifications extends Context.Service<
  Notifications,
  {
    readonly support: Effect.Effect<NotificationsSupport>;
    readonly tapped: Stream.Stream<string>;
  }
>()('@kestack/plugin-notifications/Notifications') {
  static readonly layer: Layer.Layer<Notifications> = Layer.sync(
    Notifications,
    () => {
      const target = plugin();
      return {
        support: Effect.suspend(() =>
          supportOf(target, {
            on: here(),
            native: hasNativeVersion(PLUGIN_NAME),
            notifies: typeof globalThis.Notification === 'function',
            installed: installed(),
          }),
        ),
        tapped: tappedOf(target),
      };
    },
  );
}
