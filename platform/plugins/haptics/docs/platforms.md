# Platforms

What `support` is on each platform, what plays, and what each cannot do.
No method fails anywhere: a call the device refuses is dropped.

## iOS

- **Version.** `@capacitor/haptics`, which the app installs and `cap sync`
  builds in. `support` is `Feedback` via `TapticEngine`.
  Our web version has the same name and methods as Capacitor's plugin, so one
  contract covers both.
- **What plays.** `impact` is a light, medium or heavy tap; `notification`
  is the system's success, warning or error pattern; `selection` is one
  picker tick (start, changed, end).
- **Setup.** None.
- **Without the plugin.** `Unavailable`, `AppLacksPlugin`. The web view has
  no Vibration API to fall back on.
- **Limits.** The person can turn system haptics off, and the app cannot
  tell. iPads have no Taptic Engine, so nothing plays there.

## Android

- **Version.** `@capacitor/haptics`, as on iOS. `support` is `Feedback` via
  `Vibrator`.
- **What plays.** The same three methods, made from the vibrator's effects.
  How each feels depends on the device's motor.
- **Setup.** None: the plugin declares the `VIBRATE` permission in its own
  manifest.
- **Without the plugin.** `Unavailable`, `AppLacksPlugin`, even though the
  WebView may have the Vibration API: the service offers the browser's buzz
  only in a browser.

## Web and PWA

- **Version.** Ours, over the Vibration API (`navigator.vibrate`).
- **Android browsers.** `support` is `VibrateOnly`: `vibrate(ms)` buzzes
  for that long. There is no light or heavy, only longer or shorter.
- **iOS browsers, and every desktop browser.** `support` is `Unavailable`,
  `BrowserLacksVibration`. Safari has no Vibration API; Chrome on a desktop
  has one that moves nothing, so the service looks at the OS too.
- **Patterns.** The web plugin also maps the native calls to buzzes
  (impact 10, 20 or 40 ms; a short pattern per outcome; 5 ms per tick), but
  the service never offers them in a browser: there it gives `VibrateOnly`.
- **Limits.** Chrome ignores `vibrate` until the person has touched the
  page once, and always while the phone is on Silent. A buzz of 10 or 20 ms
  can be too short for a motor to be felt.

## Desktop

There is no desktop version. `support` is `Unavailable`,
`DesktopHasNoHaptics`. A Mac's Force Touch trackpad could give feedback,
but only through native code the desktop shell does not have.
