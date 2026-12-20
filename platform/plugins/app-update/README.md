# @kestack/plugin-app-update

The native app around the page as an Effect Layer: its version, where it came from, the plugins it was built with, and whether its store has a newer one.

## Big picture

A website deploys in minutes; a native app reaches people only through its
store. So the website has to know which app it is running in. This package
gives `AppUpdate`, the service `@kestack/web-platform/app-update` declares,
inside the iOS app, the Android app and the desktop app:

- `info`: the app's version and build, its `channel` (`Store`, `Testing` or
  `Development`), and the version of each native plugin it was built with.
- `check`: whether the store has a newer app: `UpToDate`,
  `UpdateAvailable` with its version, or `NotFromStore` for a build that
  did not come from one.
- `openStore`: the app's page in its store, or the desktop app's download
  page.

`Updates` uses it when it is there: it asks the store first, and downloads
a newer website only when the app's plugins fit it. In a browser
`available` is false. What each platform does is in
[docs/platforms.md](./docs/platforms.md).

## Install

```sh
pnpm add @kestack/plugin-app-update @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps.
- `@kestack/web-platform`: declares `AppUpdate`, and runs `Updates` over it.
- `effect`: the service and its methods are Effect values.

`kestack-mobile sync` and `kestack-desktop` write the version of each
plugin the app carries into it; nothing else is set up.

## Exports

### `@kestack/plugin-app-update`

| Export           | What it does                                                          |
| ---------------- | --------------------------------------------------------------------- |
| `appUpdateLayer` | Provides `AppUpdate`: the native plugin in an app, nothing elsewhere. |
| `appUpdateOver`  | `AppUpdate` over a native plugin of your own, as in a test.           |

### `@kestack/plugin-app-update/desktop`

The desktop half. `kestack-desktop` finds it in the app's dependencies.

## Usage

### Let updates ask the store first

```ts
import { appUpdateLayer } from '@kestack/plugin-app-update';
import { webUpdates } from '@kestack/web-platform/app-update';
import { Layer } from 'effect';

const updates = webUpdates.pipe(Layer.provideMerge(appUpdateLayer));
```

### Say where the app came from

```ts
const app = yield * AppUpdate;
if (app.available) {
  const { version, channel } = yield * app.info;
}
```
