# @kestack/plugin-notifications

Notifications from the app as an Effect service: asks the person first, shows one now everywhere notifications exist, and schedules them for later in the iOS and Android apps.

## Big picture

A reminder, a finished download or a reply should reach a person who is
not looking at the app. This package is one Effect service,
`Notifications`, whose `support` says whether the app may notify yet and,
once it may, what it can do: show one now, or also schedule one for later.
The page never checks the platform itself.

`support` is read afresh each time and is one of five variants. `Ready`,
in the iOS and Android apps, has `show`, `schedule` for a time even if the
app is closed by then, `pending` and `cancel`. `ShowOnly`, in a browser or
the desktop app (`via` `Browser` or `DesktopApp`), has `show` alone: one
for later would need the page to still be open. `NeedsPermission` has
`request`, which shows the system's prompt and answers with the new
`support`. `Denied` means the person said no. `Unavailable` says why there
are none: `InstallFirst` (Safari on iOS, until the site is added to the
Home Screen), `BrowserLacksNotifications` or `AppLacksPlugin`. A
notification that does not show fails with `NotificationError`.

These are local notifications, made by the app on the device. Ones a
server sends while the app is closed are push notifications, a separate
plugin. The native version is Capacitor's own
`@capacitor/local-notifications`, which the app installs; the web version
is ours, and the desktop app runs it too. Each platform's setup and limits
are in [docs/platforms.md](./docs/platforms.md).

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, [ADR 0020](../../../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
explains `support`, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-notifications @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: registers the plugin, native in the apps and web in a
  browser.
- `@capacitor/local-notifications` (optional): the native version for the
  iOS and Android apps, and the only one that can schedule. Without it the
  apps answer `Unavailable`, `AppLacksPlugin`.
- `@kestack/web-platform`: `plugin()` picks the version and `platform()`
  says where the page runs.
- `effect`: the service and its error are Effect values.

## Exports

### `@kestack/plugin-notifications`

| Export                | What it does                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `Notifications`       | The service: `support` says whether the app may notify yet and carries the methods that notify.  |
| `Notifications.layer` | Provides the service over the LocalNotifications plugin, native in the apps and web elsewhere.   |
| `NotificationError`   | The error `show` and `schedule` fail with; its message says why the notification did not go out. |
| `Pending`             | The Schema of a scheduled notification: its id, title, body, and when it shows.                  |

## Usage

### Ask, then remind the person later

When the person asks for a reminder, ask if not asked yet, then schedule it
where the platform can, and show it now where it cannot. Adapted from
`apps/hybrid`'s Notifications page.

```ts
import { Notifications } from '@kestack/plugin-notifications';
import { Effect } from 'effect';

const remind = (at: Date) =>
  Effect.gen(function* () {
    const notifications = yield* Notifications;
    const support = yield* notifications.support;
    const after =
      support._tag === 'NeedsPermission' ? yield* support.request : support;
    const note = { title: 'Stand up', body: 'You asked to be reminded.' };
    switch (after._tag) {
      case 'Ready':
        return yield* after.schedule(note, at); // its id, for cancel
      case 'ShowOnly':
        return yield* after.show(note);
      default:
        return; // Denied, or Unavailable and why
    }
  });

Effect.runFork(
  remind(new Date(Date.now() + 60_000)).pipe(
    Effect.catchTag('NotificationError', (error) => Effect.log(error.message)),
    Effect.provide(Notifications.layer),
  ),
);
```

- `request` shows the system's prompt once; after a no, `support` is
  `Denied` and only the person can change it, in settings.
- `schedule` succeeds with the notification's id. `cancel(id)` takes it
  back, and `pending` lists the ones still waiting as `Pending` values.
- `show` shows one at once on every platform that has notifications.
