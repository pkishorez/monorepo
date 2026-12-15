# @kestack/connect-shell

Connect's iOS and Android apps: native shells that download the Hub and every app's pages and serve them from the phone, made from one shell.config.ts

## Big picture

Connect is one website, the Hub, with each app's page in a frame the Hub
mounts and speaks to only over the Host contract
([ADR 0067](../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).
This package holds its iOS and Android apps. On a phone a framed page loses
its storage and the service workers run out, so the apps do not load the
live Hub. They start from [`web/`](web/index.html), a page of their own:
it installs the Hub's bundle from `<url>/connect/hub-bundle.json` with
[`@kestack/plugin-local-pages`](../../../platform/shell/plugins/local-pages/README.md)
and serves it as the app's pages (`capacitor://kestack-page.invalid` on iOS,
`https://kestack-page.invalid` on Android). From then on the app starts in that Hub,
with no network, and the Hub installs each app's pages the same way and
updates itself. The bootstrap says "Setting up Connect" while it
downloads, and why it failed with Retry when it cannot.

They are made like Hybrid's, with
[`@kestack/mobile-shell`](../../../platform/shell/mobile/README.md), from one
`shell.config.ts`. The Shell wraps the Hub, so the config lives in the Hub,
[`@kestack/connect-hub/shell`](../hub/shell.config.ts), and this package's
[`shell.config.ts`](shell.config.ts) only re-exports it. Its `mobile.pages` names `web/`,
which gives the shells no `server.url` and no App-Bound Domains, both of
which stop WebKit loading the custom scheme local pages live on. What only
Xcode or Gradle can hold goes in `ios/` and `android/`, and anything a
person sees goes in the Hub. On iOS the web view is made by
`LocalPagesViewController`, in `CapacitorView.swift`, so the scheme is
there before Capacitor makes it.

Google refuses to sign in inside a web view, so inside an app the Hub signs
in through the system's sheet
([`@kestack/plugin-auth-session`](../../../platform/shell/plugins/auth-session/README.md)),
which comes back on the scheme `app.kishore.connect`. The Auth Worker lists
that scheme. An app older than the config's `minBuild` says to update.

The page may go only to Capacitor's own origin, the local pages it frames,
the Connect site and `auth.kishore.app` (`mobile.allowNavigation`); a link
anywhere else opens outside the app. The sign-in sheet is the system's, not
the web view's. The web view does not bounce past its edges, since the Hub
lays itself out at the screen's height.

The apps give the Hub the phone: background downloads, taps, notifications
and links other apps share
([ADR 0052](../docs/adr/0052-an-app-reaches-the-phone-through-the-hub.md)).
iOS has a share extension, `ConnectShare`, which saves a shared link in the
App Group `group.app.kishore.connect` and opens Connect on its scheme;
Android takes a `SEND` of text on its main activity. The link waits there
until an app takes it, so sharing works when Connect was closed. Downloads
run in the background session `AppDelegate` hands to
[`@kestack/plugin-background-download`](../../../platform/shell/plugins/background-download/README.md).
The extension was added once with
[`@kestack/plugin-share-target`](../../../platform/shell/plugins/share-target/README.md)'s
`scripts/add-share-extension.rb`.

## Usage

### Put the app on a phone

```sh
pnpm -F @kestack/connect-shell mobile          # installs the Hub from connect.kishore.app
pnpm -F @kestack/connect-shell ios:preview 165 # a PR's preview, on the paired iPhone
pnpm -F @kestack/connect-shell ios:device      # signed with the team in the Xcode project
xcrun devicectl device install app --device <udid> \
  apps/connect/shell/ios/build-device/Build/Products/Debug-iphoneos/App.app
pnpm -F @kestack/connect-shell ios:sim         # or a simulator, unsigned
export ANDROID_HOME=~/Library/Android/sdk
pnpm -F @kestack/connect-shell android:apk
adb install -r apps/connect/shell/android/app/build/outputs/apk/debug/app-debug.apk
```

- `mobile` writes `capacitor.config.json`, copies `web/` with a
  `shell.json` naming the site, stamps `build` on both projects, checks
  them and runs `cap sync`. Run it after changing the config, `web/` or a
  plugin.
- `ios:preview` builds an app of its own, `app.kishore.connect.preview`, named
  "PR 165 Connect" with the amber icon, installs it beside Connect and opens
  it. It deletes the preview app that was there first, with its data, as a
  phone keeps the Hub it has. Run `mobile` before the next build of Connect.
- Xcode makes both from one project: `APP_SUFFIX`, empty for Connect, ends
  every bundle id, App Group and scheme, and `APP_NAME` is under the icon.
- A native change ships in a new build: raise `build`, and raise
  `minBuild` once that build is out.
