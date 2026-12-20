# Platforms

Where each platform's share sheet comes from, what it reports back, and
where the page copies instead.

## iOS

- **Version.** `@capacitor/share`, which the app installs and `cap sync`
  builds in. `support` is `ShareSheet` via `iOS`.
  Our web version has the same name and methods as Capacitor's plugin, so one
  contract covers both.
- **Setup.** None.
- **What it reports.** Closing the sheet fails `share` with `Cancelled`.
  Capacitor says it only in words, "Share canceled", so the service reads them.
  A share that went through succeeds; which app was picked is not passed on.
- **Without the plugin.** `support` is `CopyOnly`. The service offers the
  web view's Web Share only in a browser.

## Android

- **Version.** `@capacitor/share`, as on iOS. `support` is `ShareSheet` via
  `Android`.
- **Setup.** None.
- **What it reports.** As on iOS.
- **Without the plugin.** `support` is `CopyOnly`, as on iOS.

## Web and PWA

- **Version.** Ours, over the Web Share API (`navigator.share`).
- **With Web Share** (Safari, Chrome on Android, ChromeOS and Windows,
  Edge): `support` is `ShareSheet` via `WebShare`. Closing the sheet is an
  `AbortError`, which the service turns into `Cancelled`.
- **Without it** (Firefox, Chrome on Linux): `support` is `CopyOnly`.
  `copy` writes the link, or else the title and text, with
  `navigator.clipboard.writeText`, which needs an https page and focus.
- **Limits.** Browsers allow `share` only right after a tap or click, so
  call it from the handler, not after a slow step.

## Desktop

- **macOS.** The desktop version (`./desktop`) runs in Electron's main
  process and opens the system's share menu (Mail, Messages, AirDrop,
  Notes and so on) where the pointer is. The title and text go as one block
  of words and the link apart, so apps that take a link get one. `support`
  is `ShareSheet` via `macOS`.
- **What it reports.** The menu does not say whether the person shared or
  closed it, so `share` succeeds when it closes either way, and never fails
  with `Cancelled`.
- **Windows and Linux.** There is no such menu. The desktop version lists
  only macOS, so the shell never loads it there, and `support` is
  `CopyOnly`.
