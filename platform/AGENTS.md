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
  `web-platform/`, which holds the `shell.config.ts` contract and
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
- The web is the only platform. A Shell loads the app's live site; the
  app's screens never move into a Shell. See
  [ADR 0007](../docs/adr/0007-web-is-the-only-platform.md) and
  [ADR 0019](../docs/adr/0019-a-native-app-loads-the-live-site.md). An app
  that frames many pages and must open offline installs its site instead
  ([ADR 0022](../docs/adr/0022-a-native-app-may-serve-the-site-it-installed.md)).
- A Shell never has the app's screens; they live on its site.
- Every package in `mobile-platform/`, `desktop-platform/` and `plugins/` is
  private.
- `web-platform` releases in one version with the Toolkits.
- Before changing UI in `web-platform`, use the `web-platform-guidelines`
  skill. Its words are in [web-platform/CONTEXT.md](web-platform/CONTEXT.md).
