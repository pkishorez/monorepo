# The story of the mobile shell

The mobile shell has one job: keep an app's iOS and Android projects in step
with its one `app.config.ts`. You raise `mobile.build` there, run one command, and
both projects are ready to open in Xcode and Android Studio.

## The parts

```text
cli                  the `init`, `patch` and `sync` commands
  capacitor          writes Capacitor's config and the offline page
  native             checks dependencies, patches and stamps the iOS and Android projects
config               what `app.config.ts` says of the apps, and the origins their pages run at
ios                  a Capacitor plugin that keeps every plugin for the app's own page
```

## How they work together

`cli` runs from the app's folder:

1. It reads `app.config.ts` and discovers installed plugins (direct and transitive) via `pluginPackages`.
2. `native` verifies that `@capacitor/app` and every plugin's required native Capacitor packages are direct dependencies of the app (since `cap sync` only links direct dependencies).
3. `capacitor` turns the config into `capacitor.config.json` and the shell's own pages, and `cli` writes them.
4. `init` runs `cap add` for missing platforms and `patch` idempotently inserts the Android sign-in scheme, iOS `WKAppBoundDomains`, and plugin-declared permissions / `Info.plist` keys.
5. `sync` stamps the build number, validates every project requirement against the config and plugins, and runs Capacitor's `cap sync`.

`capacitor` and `native` only turn text into text. Reading and writing files
is for `cli`. `capacitor` is also what `@kestack/mobile-platform` exports, for an
app that writes its config another way.

## The doors

There are none. `cli` uses the two parts below it, and they never use each
other. There are no exceptions either.

## Why it does what it does

**Capacitor's config**

- The shells load the live site, as a browser does. So the origin, the cookies
  and the service worker are the same everywhere
  ([ADR 0019](../../../docs/adr/0019-a-native-app-loads-the-live-site.md)).
- Capacitor still wants a web folder with an `index.html`, so it gets one that
  is never shown. The folder's real use is the offline page, for a first launch
  with no network.
- An app that serves its own pages (`mobile.pages`) gets that folder instead,
  with `shell.json` naming the site, and none of the below: App-Bound Domains
  stop WebKit loading custom schemes, which its local pages live on.
- iOS runs a web view's service worker only on the app's App-Bound Domains, and
  only when the web view may go nowhere else. So
  `limitsNavigationsToAppBoundDomains` is on.

**The projects**

- They are made once, with `cap add`, and kept in the app's repository, because
  they hold its signing and its icons. So `native` changes the build number and
  nothing else, and checks the rest.
- The bundle id is the shell's id. An extension's, such as a widget's, must
  start with it, as iOS requires.
- Without the site's domain in `Info.plist`, under `WKAppBoundDomains`, the
  site's service worker never runs. So `sync` refuses a project that lacks it.
- Android opens the app for the sign-in scheme only when its manifest says so.
  iOS needs nothing for it: its sign-in sheet hands the URL back itself.

**The command**

- In this repository it runs from `src/`, with every workspace package read
  from source, so a change needs no build
  ([ADR 0017](../../../docs/adr/0017-dev-reads-every-workspace-package-from-source.md)).
  Published, only `dist/` is there, and it runs that.

## Where a change goes

| A change like this                       | goes here       |
| ---------------------------------------- | --------------- |
| A new setting in `capacitor.config.json` | `cli/capacitor` |
| The offline page says something else     | `cli/capacitor` |
| Check one more thing in `Info.plist`     | `cli/native`    |
| Stamp the version people see, too        | `cli/native`    |
| A command beside `sync`                  | `cli`           |
| Something every iOS app needs natively   | `ios`           |
