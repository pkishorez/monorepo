# An app starts once per platform, and a plugin gives a Layer for each

Status: accepted. Replaces how
[ADR 0018](0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
picks a plugin's code; its rules for each plugin stand. Builds on
[ADR 0020](0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
and [ADR 0027](0027-a-native-app-carries-its-own-bundle.md).

## An app

```
apps/<app>/
├── src/
│   ├── app.tsx        the app itself, for every platform: its definition and its own Layers
│   ├── web.tsx        the web entry
│   ├── mobile.tsx     the mobile entry, once the app has a mobile app
│   └── desktop.tsx    the desktop entry, once the app has a desktop app
├── plugins/           the app's own plugins
└── app.config.ts      what the app is, and how each platform builds it
```

An app starts with the web entry alone. `kestack-mobile init` adds the
mobile entry and `kestack-desktop init` the desktop one.

**Each entry starts the app on its platform:** `WebApp.start` from
`@kestack/web-platform`, `MobileApp.start` from `@kestack/mobile-platform`,
`DesktopApp.start` from `@kestack/desktop-platform`. It takes the app and the
Layers the entry picks: the app's own, and a plugin's Layer for this
platform.

**A platform's start adds what every app on it needs**, without being asked,
such as `Accounts`, `AppUpdate` and `OpenUrl`. Their tags are
platform-neutral and live in `@kestack/web-platform`, so a page reads them
the same way everywhere.

**Each entry is its own build.** The web entry is the site; the mobile and
desktop entries are built into their native apps (ADR 0027). A build carries
only its platform's code: no Capacitor on the web, no Electron on a phone.

**`app.config.ts` replaces `shell.config.ts`.** `defineApp` from
`@kestack/web-platform` holds the app's id, name and url. Its `mobile` and
`desktop` parts are `defineMobile` and `defineDesktop`, from their own
platforms, so the web platform knows nothing of their options. The builds
and the platforms read it.

## A plugin

A plugin is a service that needs code outside the page (Swift, Kotlin or
Java, Node in Electron's main process) or that differs by platform. A
service that runs the same everywhere is not a plugin: it is one of the
app's own services.

```
plugins/<name>/
├── src/
│   ├── contract/   the service's tag, its support union, its errors, its calls to native code,
│   │               and its unavailable Layer: no platform code
│   ├── web/        its Layer in a browser            → "./web"
│   ├── mobile/     its Layer over Capacitor          → "./mobile"
│   └── desktop/    its Layer over the desktop app    → "./desktop"
├── ios/            Swift
├── android/        Kotlin or Java
└── package.json
```

- **One plugin is one service tag.** App code reads the tag and never knows
  which Layer gave it.
- **A plugin has only the platforms it supports.** An entry for any other
  uses its unavailable Layer, from `contract/`, and `support` says why.
- **Each Layer answers `support` for its own platform only.** The web Layer
  still tells one browser from another.
- **What a page needs and its entry does not give fails to type-check.**
- **A shared plugin and an app's own plugin have the same shape.** An app's
  plugin is a private package in `apps/<app>/plugins/<name>/`, and moving it
  to `platform/plugins/` changes only its folder.

Not decided here: how the desktop app runs the half of a plugin that lives
in Electron's main process, and how the web build finds a plugin's service
worker half. Both stay as ADR 0018 has them until then.

## Considered options

- **One build, and each plugin picks its code as it runs** (ADR 0018):
  rejected. Every build carried every platform's code, every plugin repeated
  the same check of where it runs, and a plugin an app forgot showed up only
  at runtime.
- **One site with a small loader that picks the entry**: rejected once a
  native app carries its own bundle (ADR 0027). Only a browser loads the
  site.
- **An entry adds its platform's Layer by hand**: rejected. What every app
  on a platform needs should not have to be asked for.
- **An app's plugin as a folder in `src/`, with no package**: rejected.
  Capacitor, Swift Package Manager and Gradle find native code through
  packages, and one shape makes sharing a plugin a move.

## Consequences

- The web platform no longer imports Capacitor or holds the desktop bridge.
  `plugin()` and `hasNativeVersion()` go once no plugin uses them.
- Kabuki Start splits defining an app from starting it, so one app can start
  three ways.
- Every plugin moves to this shape. Hybrid is the only app that uses them, so
  each moves in one step with no old way kept beside it.
- The workspace lists `apps/*/plugins/*`, so any app may have plugins.
