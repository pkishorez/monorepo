# Platforms

How each platform asks for permission and reads a position, the setup each
needs, and where each stops. On every platform a read asks for a fresh fix
(`maximumAge: 0`), waits 15 seconds unless told otherwise, and only while
the app is open. A position's `accuracy` is in metres: the device is within that
distance 95 times out of 100.

## iOS

- **Version.** `@capacitor/geolocation`, which the app installs and
  `cap sync` builds in. It reads Core Location.
  Our web version has the same name and methods as Capacitor's plugin, so one
  contract covers both.
- **Setup.** Add `NSLocationWhenInUseUsageDescription` to the app's
  `Info.plist`: the sentence the system prompt shows. Without it the
  prompt never appears.
- **Permission.** `request` shows the system prompt. A no makes `support`
  `Denied`; only the person can change it, in Settings. If the person
  allows only an approximate location, positions come back with a larger
  `accuracy`.
- **Services off.** With Location Services switched off for the whole
  device, `support` is `Unavailable`, `ServicesOff`.
- **Without the plugin.** The service uses the web view's Geolocation API,
  as in a browser.

## Android

- **Version.** `@capacitor/geolocation`, as on iOS. It reads Android's
  location services.
- **Setup.** Declare `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION` in
  the app's `AndroidManifest.xml`.
- **Permission.** `request` shows the system prompt. After a first no,
  Android may ask once more (Capacitor's `prompt-with-rationale`, which the
  service reads as `NeedsPermission`); after a second, `support` is
  `Denied`. The person can grant only an approximate location.
- **Services off.** With location switched off in quick settings, the
  plugin refuses and `support` is `Unavailable`, `ServicesOff`.
- **Without the plugin.** The service uses the WebView's Geolocation API.

## Web and PWA

- **Version.** Ours, over the browser's Geolocation API, with the
  Permissions API to read the person's answer without asking.
- **https only.** A page not on https, or a browser without the API, gets
  `Unavailable`, `BrowserLacksGeolocation`.
- **Asking.** A browser asks only when a position is first read, so
  `request` reads one, drops it, and reads the answer. Where the
  Permissions API cannot tell, the state reads as not asked yet.
- **Errors.** The browser's error codes map to `Denied` (1), `NoFix` (2)
  and `Timeout` (3).
- **Accuracy.** On a computer without GPS the position comes from Wi-Fi and
  can be off by hundreds of metres; `precise` cannot fix that.
- **Limits.** A watch stops when the tab is closed, and browsers may pause
  it while the tab is hidden.

## Desktop

There is no desktop version: the desktop app runs the web one. The desktop
shell grants the site's own origin the permissions it asks for, so no
prompt shows inside the app; the operating system may still ask, or refuse,
through its own location settings.
