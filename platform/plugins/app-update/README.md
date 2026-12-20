# @kestack/plugin-app-update

The native app around the page as an Effect Layer: its version, where it came from, the plugins it was built with, and whether its store has a newer one.

## Big picture

A website deploys in minutes; a native app reaches people only through its
store. So the website has to know which app it is running in. This package
gives `AppUpdate` inside the iOS app, the Android app and the desktop app:

- `info`: the app's version and build, its `channel` (`Store`, `Testing` or
  `Development`), and the version of each native plugin it was built with.
- `check`: whether the store has a newer app: `UpToDate`,
  `UpdateAvailable` with its version, or `NotFromStore` for a build that
  did not come from one.
- `openStore`: the app's page in its store, or the desktop app's download
  page.

Each app decides the order: ask the store with `AppUpdate`, then ask for a
newer website with `WebUpdate` from `@kestack/plugin-web-update`. In a browser the service is `Unavailable`, `Browser`; in an app built
without it, `AppLacksPlugin`. What each platform does is in
[docs/platforms.md](./docs/platforms.md).

## Install

```sh
pnpm add @kestack/plugin-app-update @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps.
- `@kestack/web-platform`: finds the native plugin.
- `effect`: the service and its methods are Effect values.

`kestack-mobile sync` and `kestack-desktop` write the version of each
plugin the app carries into it; nothing else is set up.

## Exports

### `@kestack/plugin-app-update`

| Export            | What it does                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| `AppUpdate`       | The service: `Available` with `info`, `check` and `openStore`, or `Unavailable` with `Browser` or `AppLacksPlugin`. |
| `AppUpdate.layer` | Provides it: the native plugin in an app, `Unavailable` elsewhere.                                                  |
| `appUpdateOver`   | `AppUpdate` over a native plugin of your own, as in a test.                                                         |
| `StoreCheck`      | What the store says: `UpToDate`, `UpdateAvailable` with its version, or `NotFromStore`.                             |
| `AppUpdateError`  | Why the app or its store could not answer.                                                                          |

### `@kestack/plugin-app-update/desktop`

The desktop half. `kestack-desktop` finds it in the app's dependencies.

## Usage

### Ask the store first, then the website

```ts
const app = yield * AppUpdate;
if (app._tag === 'Available') {
  const store = yield * app.check;
  if (store._tag === 'UpdateAvailable') return yield * app.openStore;
}
const web = yield * WebUpdate;
if (web._tag === 'Available') yield * web.check;
```

Provide both: `Layer.mergeAll(WebUpdate.layer, AppUpdate.layer)`.

### Say where the app came from

```ts
const app = yield * AppUpdate;
if (app._tag === 'Available') {
  const { version, channel } = yield * app.info;
}
```
