import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  LocalNotification,
  LocalNotificationsPlugin,
} from '../../contract/index.ts';
import { supportOf } from '../service.ts';

const fake = (state: string) => {
  let answer = state;
  const scheduled: LocalNotification[] = [];
  let tap: ((data: string) => void) | null = null;
  const plugin: LocalNotificationsPlugin = {
    addListener: async (_, listener) => {
      tap = (data) => listener({ notification: { extra: { data } } });
      return { remove: async () => void (tap = null) };
    },
    checkPermissions: async () => ({ display: answer }) as never,
    requestPermissions: async () => {
      answer = 'granted';
      return { display: answer } as never;
    },
    schedule: async ({ notifications }) => {
      scheduled.push(...notifications);
      return { notifications: notifications.map(({ id }) => ({ id })) };
    },
    getPending: async () => ({
      notifications: scheduled.flatMap(({ id, title, body, schedule }) =>
        schedule === undefined
          ? []
          : [{ id, title, body, schedule: { at: schedule.at.toISOString() } }],
      ),
    }),
    cancel: async ({ notifications }) => {
      for (const { id } of notifications) {
        const at = scheduled.findIndex((each) => each.id === id);
        if (at !== -1) scheduled.splice(at, 1);
      }
    },
  };
  return { plugin, scheduled, tap: (data: string) => tap?.(data) };
};

const phone = {
  on: { shell: 'ios', os: 'ios' },
  native: true,
  notifies: false,
  installed: false,
} as const;

describe('Notifications support', () => {
  it('asks first, then shows and schedules in an app', async () => {
    const { plugin, scheduled } = fake('prompt');
    const asked = await Effect.runPromise(supportOf(plugin, phone));
    if (asked._tag !== 'NeedsPermission') throw new Error(asked._tag);
    const ready = await Effect.runPromise(asked.request);
    if (ready._tag !== 'Ready') throw new Error(ready._tag);
    await Effect.runPromise(ready.show({ title: 'Hi', body: 'Now' }));
    const at = new Date(Date.UTC(2030, 0, 1));
    const id = await Effect.runPromise(
      ready.schedule({ title: 'Later', body: 'At new year' }, at),
    );
    expect(scheduled).toHaveLength(2);
    expect(await Effect.runPromise(ready.pending)).toEqual([
      { id, title: 'Later', body: 'At new year', at: at.getTime() },
    ]);
    await Effect.runPromise(ready.cancel(id));
    expect(await Effect.runPromise(ready.pending)).toEqual([]);
  });

  it('gives back the data of a notification the person taps', async () => {
    const { plugin, scheduled, tap } = fake('granted');
    const ready = await Effect.runPromise(supportOf(plugin, phone));
    if (ready._tag !== 'Ready') throw new Error(ready._tag);
    await Effect.runPromise(
      ready.show({ title: 'Kept', body: 'Talk', data: 'video' }),
    );
    expect(scheduled[0]?.extra).toEqual({ data: 'video' });
    await Effect.runPromise(
      ready.schedule(
        { title: 'Later', body: 'Open downloads', deepLink: '/downloads' },
        new Date(Date.UTC(2030, 0, 1)),
      ),
    );
    expect(scheduled[1]?.extra).toEqual({ data: '/downloads' });
    const tapped = Effect.runPromise(
      ready.tapped.pipe(Stream.take(1), Stream.runCollect),
    );
    await new Promise((done) => setTimeout(done, 0));
    tap('video');
    expect([...(await tapped)]).toEqual(['video']);
  });

  it('only shows from a page, in a browser or the desktop app', async () => {
    const page = (shell: 'web' | 'desktop') =>
      Effect.runPromise(
        supportOf(fake('granted').plugin, {
          on: { shell, os: 'macos' },
          native: false,
          notifies: true,
          installed: false,
        }),
      );
    expect(await page('web')).toMatchObject({
      _tag: 'ShowOnly',
      via: 'Browser',
    });
    expect(await page('desktop')).toMatchObject({ via: 'DesktopApp' });
  });

  it('says why there are none', async () => {
    const none = (
      on: { shell: 'web' | 'android'; os: 'ios' | 'linux' | 'android' },
      installed = false,
    ) =>
      Effect.runPromise(
        supportOf(fake('granted').plugin, {
          on,
          native: false,
          notifies: false,
          installed,
        }),
      );
    expect(await none({ shell: 'web', os: 'ios' })).toMatchObject({
      reason: 'InstallFirst',
    });
    expect(await none({ shell: 'web', os: 'ios' }, true)).toMatchObject({
      reason: 'BrowserLacksNotifications',
    });
    expect(await none({ shell: 'android', os: 'android' })).toMatchObject({
      reason: 'AppLacksPlugin',
    });
    expect(
      await Effect.runPromise(supportOf(fake('denied').plugin, phone)),
    ).toEqual({ _tag: 'Denied' });
  });
});
