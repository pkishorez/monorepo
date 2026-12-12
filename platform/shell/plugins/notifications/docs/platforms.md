# Platforms

How each platform asks, shows and schedules, the setup each needs, and
where each stops.

In the iOS and Android apps, a tap on a notification is kept by the native code
until the page listens, so `tapped` also gives the one that opened the app.

## iOS

- **Version.** `@capacitor/local-notifications`, which the app installs and
  `cap sync` builds in. `support` is `Ready` once allowed.
  Our web version has the same name and methods as Capacitor's plugin, so one
  contract covers both.
- **Setup.** None.
- **Permission.** `request` shows the system prompt. A no makes `support`
  `Denied`; only the person can change it, in Settings.
- **Scheduling.** A scheduled notification is handed to the system, so it
  shows at its time even if the app is closed or the phone restarted.
  `pending` asks the system what is still waiting.
- **Limits.** iOS keeps at most 64 scheduled notifications per app.

## Android

- **Version.** `@capacitor/local-notifications`, as on iOS.
- **Setup.** Declare `POST_NOTIFICATIONS` in the app's
  `AndroidManifest.xml`. Android 13 and later show nothing without it.
- **Permission.** On Android 13 and later, `request` shows the system
  prompt. After a first no, Android may ask once more (Capacitor's
  `prompt-with-rationale`, read as `NeedsPermission`); after a second,
  `support` is `Denied`. Older versions allow notifications from install.
- **Scheduling.** Each one is an alarm with `allowWhileIdle`, so it shows
  during Doze. On Android 12 and later, an exact time needs the
  `SCHEDULE_EXACT_ALARM` permission; without it the system may show it
  some minutes late.
- **Ids.** The service picks a random 31-bit id for each, as Android
  requires.

## Web and PWA

- **Version.** Ours, over the Notification API. `support` is `ShowOnly`,
  `Browser`, once allowed.
- **Showing.** A page's `new Notification` shows at once. Android's
  browsers refuse it, so there the notification goes through the page's
  service worker registration; a page without a service worker cannot
  notify on Android.
- **No scheduling.** One for later would wait on a timer in the page and be
  lost when it closes, so the service offers only `show`.
- **Safari on iOS.** Only a site added to the Home Screen may notify. In
  the browser itself `support` is `Unavailable`, `InstallFirst`.
- **Elsewhere.** A browser without the API, or one that refuses to read the
  permission, gets `Unavailable`, `BrowserLacksNotifications`.

## Desktop

There is no desktop version: the desktop app runs the web one, and Electron
shows each notification as the system's own. `support` is `ShowOnly`,
`DesktopApp`. The desktop shell grants the site's own origin the
permissions it asks for, so no prompt shows inside the app; the operating
system's notification settings still apply. Like a browser, it cannot
schedule.
