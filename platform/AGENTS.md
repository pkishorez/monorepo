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
- `shell/`: the native side of a kestack app. The desktop and mobile Shells,
  and the Shell Plugins they carry. Read [shell/AGENTS.md](shell/AGENTS.md).
- `brand/`: every kestack logo, and the command that draws each app's
  favicons and icons from them.

## What belongs here

A choice every kestack app gets. Code that is useful without kestack goes
to `foundation/`. Code only one app needs stays in that app.

## Dependencies

- May import `foundation/`. Never `apps/` or `devtools/`.
- `shell/` and `brand/` use `web-platform/`. `web-platform/` uses neither.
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
- `web-platform` releases in one version with the Toolkits.
- Before changing UI in `web-platform`, use the `web-platform-guidelines`
  skill. Its words are in [web-platform/CONTEXT.md](web-platform/CONTEXT.md).
