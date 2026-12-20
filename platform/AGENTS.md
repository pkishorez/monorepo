# platform

The opinionated way to build a kestack app. Everything here decides for
every kestack app without asking. An author who wants none of it uses
`foundation/` directly.

## What is here

- `web-platform/`: the Web Platform, `@kestack/web-platform`. A PWA on
  Kabuki Start from one config, with its APIs, Backends, Accounts and
  Session, its Theme, and the UI to build screens with.
- `cli-platform/`: the CLI Platform, `@kestack/cli-platform`. What a program
  on a computer needs: its folder, downloads, a database, running in the
  background, and one instance at a time.
- `mobile-platform/`: `@kestack/mobile-platform`, the iOS and Android Shells on
  Capacitor and the `kestack-mobile` CLI. Its skill is
  [mobile-platform/SKILL.md](mobile-platform/SKILL.md).
- `desktop-platform/`: `@kestack/desktop-platform`, the desktop Shell on
  Electron and the `kestack-desktop` CLI. Its skill is
  [desktop-platform/SKILL.md](desktop-platform/SKILL.md).
- `plugins/`: the Shell Plugins more than one app uses, such as
  `background-download`, `haptics` and `share`. Read
  [plugins/AGENTS.md](plugins/AGENTS.md).
- `brand/`: every kestack logo, and the command that draws each app's
  favicons and icons from them.

## What belongs here

A choice every kestack app gets. Code that is useful without kestack goes
to `foundation/`. Code only one app needs stays in that app.

## Dependencies

- May import `foundation/`. Never `apps/` or `devtools/`.
- `mobile-platform/`, `desktop-platform/`, `plugins/` and `brand/` use
  `web-platform/`, which holds `defineApp`, what `app.config.ts` is written with, and
  `plugin()`. `web-platform/` uses none of them.
- A plugin with a desktop half imports `desktopPlugin` from
  `@kestack/desktop-platform`: the only import of a Shell a plugin makes. A
  Shell never imports a plugin; it finds the plugins in the app's
  dependencies.
- `cli-platform/` uses none of them, and none of them uses it.

## Rules

- The Web Platform may break and move fast. What persists (tables, the
  sign-in service, the wire contract) belongs to the Toolkits and changes
  only through their doors. See
  [ADR 0006](../docs/adr/0006-platforms-may-break-toolkits-keep-what-persists.md).
- The app's screens are web code, written once
  ([ADR 0007](../docs/adr/0007-web-is-the-only-platform.md)). Each platform
  starts them from its own entry, with the Layers that entry picks, and a
  plugin gives one Layer per platform
  ([ADR 0028](../docs/adr/0028-an-app-starts-once-per-platform-and-a-plugin-gives-a-layer-for-each.md)).
- A native app carries its own bundle, and updates install on top of it
  ([ADR 0027](../docs/adr/0027-a-native-app-carries-its-own-bundle.md)).
- An app updates its website through `WebUpdate` from
  `@kestack/plugin-web-update`: the service worker in a browser, the app
  itself in a native app
  ([ADR 0031](../docs/adr/0031-a-native-app-updates-its-own-copy-of-the-website.md)).
  Never change the service worker without reading its rules in
  [ADR 0029](../docs/adr/0029-one-manifest-and-one-updates-service-on-every-platform.md).
- Every package in `mobile-platform/`, `desktop-platform/` and `plugins/` is
  private.
- `web-platform` releases in one version with the Toolkits.
- Before changing UI in `web-platform`, use the `web-platform-guidelines`
  skill. Its words are in [web-platform/CONTEXT.md](web-platform/CONTEXT.md).
