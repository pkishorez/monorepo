# @kestack/mobile-platform

The iOS and Android shells of a kestack app: Capacitor's config, the shell's own offline page and its build number, made from the app's one app.config.ts.

## Big picture

A kestack app is one website. Its iOS and Android apps are Capacitor shells
that load that live site, as a browser does, so the origin, cookies and
service worker are the same everywhere
([ADR 0019](../../docs/adr/0019-a-native-app-loads-the-live-site.md)). What
differs between apps is a handful of facts (an id, a name, a URL, a build
number), and the app writes those once in its `app.config.ts`: `defineApp`
from `@kestack/web-platform/config`, with its `mobile` part made by
`defineMobile` from `@kestack/mobile-platform/config`.

`kestack-mobile` turns that file into everything Capacitor needs and keeps the
app's iOS and Android projects in step with it: `init` scaffolds the projects
and patches `Info.plist` and `AndroidManifest.xml`, `patch` idempotently adds
any missing sign-in scheme, App-Bound Domains or plugin permissions, and `sync`
verifies every direct Capacitor plugin dependency (including `@capacitor/app`,
`@capacitor/keyboard` and packages required by installed `@kestack/plugin-*` packages), writes
`capacitor.config.json` (with the version of each plugin the app carries, under
`plugins.Kestack`) and the offline page, stamps `build` on both projects,
validates each one against the config and plugin requirements, and runs
`cap sync`. The desktop shell, [`@kestack/desktop-platform`](../desktop-platform), is made
from the same file. End-to-end instructions are in [SKILL.md](./SKILL.md).

How plugins, platforms and shells fit together is in
[docs/plugins.md](../../docs/plugins.md). How this one is split, and where a
change goes, is in [docs/story.md](./docs/story.md).

## Install

```sh
pnpm add -D @kestack/mobile-platform @capacitor/cli
pnpm add @kestack/web-platform @capacitor/app @capacitor/keyboard
```

- `@capacitor/cli`: `cap sync` adds each plugin's native half to the projects.
- `@kestack/web-platform`: `defineApp`, which `app.config.ts` is written with.
- `@capacitor/app`: its native half tells the page when the app is opened from a link.
- `@capacitor/keyboard`: tells the page, as the keyboard starts to move, how
  much of it the keyboard will cover. The web view itself never resizes, on
  iOS and Android alike, so the page makes the room itself and its header
  stays still. Android's main activity is set to `adjustNothing` to match.

## Exports

### `@kestack/mobile-platform`

| Export            | What it does                                                              |
| ----------------- | ------------------------------------------------------------------------- |
| `capacitorConfig` | Capacitor's config for a shell config and the URL its shells load.        |
| `offlinePage`     | The page a shell shows when its first launch finds no network.            |
| `indexPage`       | The `index.html` Capacitor requires in its web folder, never shown.       |
| `WEB_DIR`         | Where the shell's own pages are written, beside the app's `package.json`. |
| `ownPages`        | Whether the shells start from the app's own pages (`mobile.pages`).       |
| `shellJson`       | The `shell.json` written beside those pages, naming the site.             |
| `carried`         | The version of each Capacitor plugin the app is built with.               |

The `kestack-mobile` command is the usual way in; these are what it writes.

## Usage

### Make an app's iOS and Android shells

Describe the shells once, add the projects with Capacitor, then sync
whenever the config, a plugin or the native code changes:

```ts
// app.config.ts
import { defineMobile } from '@kestack/mobile-platform/config';
import { defineApp } from '@kestack/web-platform/config';

export default defineApp({
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  mobile: defineMobile({ build: 1 }),
});
```

```sh
pnpm kestack-mobile init          # first time: cap add ios/android, patch native files, sync
pnpm kestack-mobile patch         # idempotently add sign-in scheme, App-Bound Domains & plugin permissions
pnpm kestack-mobile sync          # validate deps & native files, stamp build, run cap sync
SHELL_URL=https://pr12-notes.example.app pnpm kestack-mobile sync
```

- The shells load `--url`, else `SHELL_URL`, else the config's `url`.
- `capacitor.config.json` and `.shell/` are written each time; keep them out of git.
- Raise `build` with every native change. A website that needs newer plugins
  than an installed app has asks for an update from the store: see `AppUpdate`
  in [`@kestack/web-platform/app-update`](../web-platform/README.md).

### Start from the app's own pages

An app that downloads its pages and serves them itself, such as with
`@kestack/plugin-local-pages`, names a folder of its own pages instead of
loading the live site:

```ts
export default defineApp({
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  mobile: defineMobile({
    build: 1,
    pages: 'web',
    allowNavigation: ['auth.example.app'],
  }),
});
```

```sh
pnpm kestack-mobile patch         # once: takes WKAppBoundDomains out of Info.plist
pnpm kestack-mobile sync          # copies web/ and writes web/shell.json beside it
```

- `sync` copies the folder into `.shell/mobile/` and writes `shell.json`
  with the URL (`--url`, `SHELL_URL` or `url`), so the page knows the site.
- The config gets no `server.url` and no `limitsNavigationsToAppBoundDomains`,
  and `sync` refuses an `Info.plist` with `WKAppBoundDomains`: either stops
  WebKit loading custom schemes. iOS then runs no service worker.
- The page may navigate to the site's host and `allowNavigation`'s; anywhere
  else opens outside the app.
