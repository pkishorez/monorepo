# platform/shell

The native side of a kestack app. A Shell is a native window that loads the
app's live site, as a browser does. A Shell Plugin is an Effect service that
works everywhere and that a Shell can do better. How the two fit is in
[docs/plugins.md](../../docs/plugins.md). Read it before you change anything
here.

## What is here

- `desktop/`: `@kestack/desktop-shell`, the Electron app and the
  `kestack-desktop` CLI. Its skill is [desktop/SKILL.md](desktop/SKILL.md).
- `mobile/`: `@kestack/mobile-shell`, the Capacitor iOS and Android apps and
  the `kestack-mobile` CLI. Its skill is [mobile/SKILL.md](mobile/SKILL.md).
- `plugins/`: the Shell Plugins more than one app uses, such as
  `background-download`, `haptics` and `share`.

## What belongs here

- A Shell: what every kestack app gets in a native window.
- A Shell Plugin that two or more apps use. A plugin only one app uses
  lives in that app's own `plugins/` folder, and may run on one platform
  only.

## Dependencies

- Shells and plugins use `@kestack/web-platform`. It holds the
  `shell.config.ts` contract and `plugin()`, which picks a plugin's version
  per platform.
- A plugin with a desktop half imports `desktopPlugin` from
  `@kestack/desktop-shell`. That is the only import of a Shell a plugin
  makes.
- A plugin may use another plugin, as `background-download` uses
  `live-status`. A Shell never imports a plugin; it finds the plugins in the
  app's dependencies.

## Rules

- A Shell never has the app's screens. The app's screens live on its site.
  See [ADR 0019](../../docs/adr/0019-a-native-app-loads-the-live-site.md).
- A plugin is one Effect service, and the platform picks its code. See
  [ADR 0018](../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md).
- A plugin says what it can do on this platform as its own tagged union.
  See [ADR 0020](../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md).
- Every plugin has the same folder shape, given in
  [docs/plugins.md](../../docs/plugins.md). A new plugin copies it.
- Every package here is private.
- The apps' Xcode projects point at a plugin's `ios/` folder by a relative
  path. When a plugin moves, update
  `apps/*/ios/App/App.xcodeproj/project.pbxproj`.
