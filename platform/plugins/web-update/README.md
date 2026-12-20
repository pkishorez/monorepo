# @kestack/plugin-web-update

The app's website, kept up to date, as an Effect Layer: the service worker in a browser, and a downloaded copy the app checks, verifies and switches to inside the iOS, Android and desktop apps.

## Big picture

A kestack app is one website. In a browser its service worker keeps it up
to date. A native app carries a copy of the website instead, built with it,
and keeps that copy up to date itself
([ADR 0031](../../../docs/adr/0031-a-native-app-updates-its-own-copy-of-the-website.md)).
This package gives one service for both, `WebUpdate`:

- `current`: the version running now, when it was built and downloaded,
  and its files.
- `check`: asks the site for a newer version. One found downloads by
  itself, each file checked against its size and sha256.
- `switchToNew`: opens the downloaded version now; the page reloads. A
  native app also opens it on its next launch.
- `status`: what is happening, with download progress.

A native app checks at launch, keeps one downloaded version, and never
rolls back. It refuses a version that needs newer plugins than it was built
with, and says `NeedsNewerApp`: ask `AppUpdate` from
`@kestack/plugin-app-update` for the store. An app built without this
plugin is `Unavailable`, `AppLacksPlugin`. What each platform does is in
[docs/platforms.md](./docs/platforms.md).

## Install

```sh
pnpm add @kestack/plugin-web-update @kestack/web-platform @kestack/kabuki @capacitor/core effect
```

- `@kestack/kabuki`: the service worker's client, in a browser.
- `@kestack/web-platform`: finds the native plugin, and reads the manifest.
- `@capacitor/core`: reaches the native plugin in the apps.
- `effect`: the service and its methods are Effect values.

`kestack-mobile sync` and `kestack-desktop` copy the built website into the
app and name the site its updates come from; nothing else is set up.

## Exports

### `@kestack/plugin-web-update`

| Export                | What it does                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `WebUpdate`           | The service: `Available` with `current`, `check`, `switchToNew` and `status`, or `Unavailable`, `AppLacksPlugin`.         |
| `WebUpdate.layer`     | Provides it: the service worker in a browser, the app's own half in a native app.                                         |
| `Checked`             | What `check` found: `Latest`, `Downloading`, `Downloaded` or `NeedsNewerApp`.                                             |
| `UpdateStatus`        | What `status` streams: `Idle`, `Checking`, `Downloading` with `done` of `total`, `Downloaded`, `NeedsNewerApp`, `Failed`. |
| `UpdateError`         | Why `check` or `switchToNew` could not do what it was asked.                                                              |
| `webUpdateOverPwa`    | `WebUpdate` over a PWA client of your own, as in a test.                                                                  |
| `webUpdateOverNative` | `WebUpdate` over a native plugin of your own, as in a test.                                                               |

### `@kestack/plugin-web-update/desktop`

The desktop half. `kestack-desktop` finds it in the app's dependencies.

## Usage

```ts
const web = yield * WebUpdate;
if (web._tag === 'Available') {
  const checked = yield * web.check;
  if (checked._tag === 'Downloaded') yield * web.switchToNew;
}
```

Provide it with the app's other services:
`Layer.mergeAll(WebUpdate.layer, AppUpdate.layer)`.
