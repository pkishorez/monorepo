# @kestack/mobile-platform

The iOS and Android apps of a kestack app: Capacitor's config, the website they carry and their build number, made from the app's one app.config.ts.

## Big picture

A kestack app is one website. Its iOS and Android apps are Capacitor shells
that carry a copy of that website, built with it, and keep it up to date
through `@kestack/plugin-web-update`
([ADR 0031](../../docs/adr/0031-a-native-app-updates-its-own-copy-of-the-website.md)). What
differs between apps is a handful of facts (an id, a name, a URL, a build
number), and the app writes those once in its `app.config.ts`: `defineApp`
from `@kestack/web-platform/config`, with its `mobile` part made by
`defineMobile` from `@kestack/mobile-platform/config`.

`kestack-mobile` turns that file into everything Capacitor needs and keeps the
app's iOS and Android projects in step with it: `init` scaffolds the projects
and patches `Info.plist` and `AndroidManifest.xml`, `patch` idempotently adds
any missing sign-in scheme or plugin permissions, and `sync`
verifies every direct Capacitor plugin dependency (including `@capacitor/app`,
`@capacitor/keyboard` and packages required by installed `@kestack/plugin-*` packages), writes
`capacitor.config.json` (with the site its updates come from and the version
of each plugin the app carries, under `plugins.Kestack`), copies the built
website into the app, stamps `build` on both projects,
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
| `capacitorConfig` | Capacitor's config for a shell config and the site its updates come from. |
| `WEB_DIR`         | Where the website the app carries is copied, beside its `package.json`.   |
| `carried`         | The version of each Capacitor plugin the app is built with.               |

The `kestack-mobile` command is the usual way in; these are what it writes.

### `@kestack/mobile-platform/config`

| Export           | What it does                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| `defineMobile`   | The `mobile` part of `app.config.ts`: the build number and the hosts the app may go to.           |
| `mobileAppOf`    | That config checked: it throws when the app has no `mobile` part.                                 |
| `OWN_HOSTNAME`   | The host the app serves its website at: `kestack-page.invalid`.                                   |
| `MOBILE_ORIGINS` | The origins the website runs at inside the apps: `capacitor://` on iOS and `https://` on Android. |

### The app's own half

The package is a Capacitor plugin too, which `cap sync` finds and adds to the
iOS project. It has nothing to call: it keeps every plugin for the website
itself, so a page the website shows in an `<iframe>` can't reach one.
Capacitor does this on Android already.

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
pnpm kestack-mobile patch         # idempotently add sign-in scheme & plugin permissions
pnpm kestack-mobile sync          # copy the built website, validate, stamp build, run cap sync
SHELL_URL=https://pr12-notes.example.app pnpm kestack-mobile sync
```

- Build the website first: `sync` copies it from `dist/`, or `--dist`.
- Its updates come from `--url`, else `SHELL_URL`, else the config's `url`.
- The app serves the website at `kestack-page.invalid`. The Auth Worker's
  `deviceOrigins` and the app's backend must list `MOBILE_ORIGINS`.
  `mobile.allowNavigation` lists other hosts the page may go to; anywhere
  else opens outside the app.
- `capacitor.config.json` and `.shell/` are written each time; keep them out of git.
- Raise `build` with every native change. An installed app refuses a website
  that needs newer plugins than it has, until it is updated from the store.
