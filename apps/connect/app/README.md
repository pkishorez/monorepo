# @kestack/connect-app

Connect's iOS and Android apps: native shells that load the live Hub, so every app's frame keeps its offline data, made from one shell.config.ts

## Big picture

Connect is one website, the Hub, with each app in a frame on its own site
([ADR 0048](../docs/adr/0048-pages-reload-into-a-new-version-and-each-app-installs-on-its-own.md)).
This package holds its iOS and Android apps. Each is a Capacitor shell that
loads the live Hub as a browser does: the same origin, cookies and service
worker, so a deploy reaches the apps at once and they work offline after the
first launch. They are made like Hybrid's, with
[`@kestack/mobile-shell`](../../../shells/mobile/README.md), from the one
[`shell.config.ts`](shell.config.ts) here
([ADR 0019](../../../docs/adr/0019-a-native-app-loads-the-live-site.md)).

The Hub reads that config too, through `@kestack/connect-app/shell`.
Google refuses to sign in inside a web view, so inside an app the Hub signs
in through the system's sheet
([`@kestack/plugin-auth-session`](../../../plugins/auth-session/README.md)),
which comes back on the scheme `app.kishore.connect`. The Auth Worker lists
that scheme. An app older than the config's `minBuild` says to update.

The iOS app lists `kishore.app` among its App-Bound Domains, which covers
the Hub and every app's site. Without that, iOS runs no service worker in
it. The web view does not bounce past its edges, since the Hub lays itself
out at the screen's height.

## Usage

### Put the app on a phone

```sh
pnpm -F @kestack/connect-app mobile          # loads connect.kishore.app
SHELL_URL=https://pr165-connect.kishore.app pnpm -F @kestack/connect-app mobile
pnpm -F @kestack/connect-app ios:device      # signed with the team in the Xcode project
xcrun devicectl device install app --device <udid> \
  apps/connect/app/ios/build-device/Build/Products/Debug-iphoneos/App.app
pnpm -F @kestack/connect-app ios:sim         # or a simulator, unsigned
export ANDROID_HOME=~/Library/Android/sdk
pnpm -F @kestack/connect-app android:apk
adb install -r apps/connect/app/android/app/build/outputs/apk/debug/app-debug.apk
```

- `mobile` writes `capacitor.config.json` and the shell's offline page from
  `shell.config.ts`, stamps `build` on both projects, checks them and runs
  `cap sync`. Run it after changing the config or a plugin.
- The shells load `SHELL_URL` when set, such as a PR's preview. The Hub
  there must sign in through the Auth Worker that lists the scheme.
- A native change ships in a new build: raise `build`, and raise
  `minBuild` once that build is out.
