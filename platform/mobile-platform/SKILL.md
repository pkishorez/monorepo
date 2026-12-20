---
name: mobile-platform
description: Turn a @kestack/web-platform web app into iOS and Android apps with @kestack/mobile-platform (the kestack-mobile CLI). Use when adding iOS or Android shells to an existing web-platform app, scaffolding native projects with kestack-mobile init, patching Info.plist or AndroidManifest.xml with kestack-mobile patch, syncing plugins and build numbers with kestack-mobile sync, wiring Shell Plugins over Capacitor, or shipping a native build update.
---

# mobile-platform (`@kestack/mobile-platform`)

`@kestack/mobile-platform` turns any deployed `@kestack/web-platform` web app into
native iOS and Android apps without duplicating the app. Each mobile app is a
Capacitor shell that loads the app's **live HTTPS site** (`server.url`), not a
bundled copy of `dist/`.

Because the WebView loads the same HTTPS origin as the browser:

- **Cookies work identically** across the app, its APIs, and iframes.
- **Deploys reach native apps immediately** through the app's PWA service
  worker, which also keeps the app working offline after its first online launch
  (launch #1 offline shows a small bundled `offline.html`).
- **Native capabilities are Effect Services**: your web pages depend on Shell
  Plugins (`@kestack/plugin-haptics`, `@kestack/plugin-notifications`, etc.) and
  match on their `support` discriminated union. They never import Capacitor or
  branch on platform.

## End-to-end: turn a web-platform app into iOS and Android apps

### 1. Describe the app once in `app.config.ts`

```ts
// app.config.ts
import { defineMobile } from '@kestack/mobile-platform/config';
import { defineApp } from '@kestack/web-platform/config';

export default defineApp({
  id: 'app.example.notes', // iOS bundle id, Android applicationId, and OAuth callback scheme
  name: 'Notes',
  url: 'https://notes.example.app',
  mobile: defineMobile({
    build: 1, // stamped onto CFBundleVersion and versionCode
    minBuild: 1, // oldest native build the live site supports
    updateUrl: 'https://notes.example.app/download', // optional link in <ShellUpdate />
  }),
});
```

### 2. Install the mobile shell and required Capacitor packages

```sh
pnpm add @capacitor/app @capacitor/keyboard
pnpm add -D @kestack/mobile-platform @capacitor/cli @capacitor/ios @capacitor/android
```

- `@capacitor/keyboard` is required in `dependencies`: the shell tells the
  page how much the keyboard covers with it, and never resizes the page, on
  iOS and Android alike.
- `@capacitor/app` is required in `dependencies` so `<ShellUpdate />` can read
  the installed native build number.
- **Direct Capacitor plugin rule**: `cap sync` only links native plugins listed
  in the app's **direct** `dependencies`. For any `@kestack/plugin-*` that wraps
  an official Capacitor plugin (e.g. `@kestack/plugin-haptics` ->
  `@capacitor/haptics`, `@kestack/plugin-notifications` ->
  `@capacitor/local-notifications`, `@kestack/plugin-location` ->
  `@capacitor/geolocation`, `@kestack/plugin-share` -> `@capacitor/share`),
  install that `@capacitor/*` package directly in the app's `dependencies`.
  `kestack-mobile sync` and `kestack-mobile init` check every direct and
  transitive plugin's `kestack.plugin.capacitor` manifest and fail with the
  exact `pnpm add ...` command if anything is missing.

### 3. Wire `<ShellUpdate />` and shell sign-in in the web app

```tsx
// src/client/app.tsx
import { Layer } from 'effect';
import { accounts } from '@kestack/plugin-auth-session';
import { Haptics } from '@kestack/plugin-haptics';
import config from '../../app.config.ts';

const layer = Layer.mergeAll(
  Api.layer,
  Haptics.layer,
  accounts({ url: import.meta.env.VITE_AUTH_URL, app: config }),
);
```

```tsx
// In your root layout
import { ShellUpdate } from '@kestack/web-platform/shell';
import config from '../../app.config.ts';

<ShellUpdate app={config} />;
```

If the app signs in with Google or another OAuth provider that blocks WebViews,
list the app's `id` (e.g. `app.example.notes`) in the Auth Worker's `nativeSchemes`
so `@kestack/plugin-auth-session` can return from `ASWebAuthenticationSession`
(iOS) or Chrome Custom Tabs (Android).

### 4. Ignore generated files in `.gitignore`

Keep `ios/` and `android/` committed (they hold icons, signing, and any
extensions), and ignore the generated files:

```gitignore
.shell/
capacitor.config.json
```

### 5. Scaffold, patch, and sync the native projects

Run once to create `ios/` and `android/` and configure them automatically:

```sh
pnpm kestack-mobile init                # creates both ios/ and android/
pnpm kestack-mobile init ios            # or one platform at a time
```

What `kestack-mobile init` does automatically:

1. Verifies `@capacitor/app`, `@capacitor/keyboard` and every required Capacitor native dependency.
2. Generates `capacitor.config.json` (with `server.url` and
   `ios.limitsNavigationsToAppBoundDomains: true`) and `.shell/mobile/{index.html,offline.html}`.
3. Runs `cap add ios` and/or `cap add android` (skipping folders that already exist).
4. Patches `android/app/src/main/AndroidManifest.xml` with the `shell.id`
   sign-in `<intent-filter>`, `adjustNothing` on the main activity, and any
   plugin-declared Android permissions.
5. Patches `ios/App/App/Info.plist` with `WKAppBoundDomains` (required for
   service workers in `WKWebView`) and default entries for any plugin-declared
   `plistKeys` (such as `NSLocationWhenInUseUsageDescription`).
6. Stamps `shell.build` onto `versionCode` and `CURRENT_PROJECT_VERSION` and
   runs `cap sync`.

Whenever you add a new plugin, change the URL, or bump `build`:

```sh
pnpm kestack-mobile patch               # idempotently add newly required manifest/plist entries
pnpm kestack-mobile sync                # validate everything, stamp build, and run cap sync
```

An app that serves its own pages (with `@kestack/plugin-local-pages`) sets
`pages: 'web'` in `defineMobile`: the shells then start from
`web/index.html` (with `web/shell.json` naming the site), with no
`server.url` and no App-Bound Domains, at the hostname `kestack-page.invalid`,
which the Auth Worker's `deviceOrigins` and the app's backend must list. Run `kestack-mobile patch` once to
take `WKAppBoundDomains` out of `Info.plist`. `mobile.allowNavigation` lists
other hosts the page may navigate to; anything else opens outside the app.

To point the shells at a PR preview or local HTTPS server instead of
`shell.url`, pass `--url` or set `SHELL_URL`:

```sh
SHELL_URL=https://pr12-notes.example.app pnpm kestack-mobile sync
pnpm kestack-mobile sync --url https://notes.example.computer
```

## How a plugin call reaches native code

```text
Page code ─► yield* (yield* Haptics).support
               └─► plugin('Haptics', { web }) in @kestack/web-platform/plugins
                     ├─ iOS shell     (window.webkit.messageHandlers.bridge) ─► Swift CAPPlugin
                     ├─ Android shell (window.androidBridge)                 ─► Java Plugin
                     └─ Browser / missing plugin                             ─► lazy web fallback
```

- Every plugin declares its own `support` tagged union; methods that only exist
  on mobile live only on those variants.
- A plugin package may declare mobile requirements in its `package.json` under
  `kestack.plugin`:
  ```json
  {
    "kestack": {
      "plugin": {
        "capacitor": ["@capacitor/geolocation"],
        "ios": { "plistKeys": ["NSLocationWhenInUseUsageDescription"] },
        "android": {
          "permissions": [
            "android.permission.ACCESS_COARSE_LOCATION",
            "android.permission.ACCESS_FINE_LOCATION"
          ]
        }
      }
    }
  }
  ```

## Building and running

- **Android debug APK**:
  ```sh
  cd android && ./gradlew assembleDebug
  adb install -r android/app/build/outputs/apk/debug/app-debug.apk
  ```
- **iOS Simulator**:
  ```sh
  xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
    -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
    -derivedDataPath ios/build CODE_SIGNING_ALLOWED=NO build
  ```
  If testing against a local Portless HTTPS dev server in the iOS Simulator,
  trust its root CA once:
  `xcrun simctl keychain booted add-root-cert ~/.portless/ca.pem`.
- **iOS device / App Store**: Open `ios/App/App.xcodeproj` in Xcode, set your
  Signing Team, and review any placeholder usage strings added by
  `kestack-mobile patch` in `Info.plist`.

## What still requires manual native setup

`kestack-mobile` automates config, build numbers, dependency checks,
`WKAppBoundDomains`, Android sign-in intent filters, and plugin permissions.
Three native steps still live in the app's own `ios/` or `android/` project:

1. **Signing & app icons** in Xcode and Android Studio.
2. **iOS background URLSession wakeups**: if using
   `@kestack/plugin-background-download` or `@kestack/plugin-background-sync`,
   forward `application(_:handleEventsForBackgroundURLSession:completionHandler:)`
   in `AppDelegate.swift`.
3. **iOS app extensions** (such as a Live Activity widget or Share Extension):
   run the plugin's setup script once to add the extension target in Xcode.

## Shipping a native change

1. Make the native or plugin change and raise `mobile.build` in `app.config.ts`.
2. Run `pnpm kestack-mobile sync`, build, and submit to App Store / Play Store.
3. Only **after** the new build is live in the stores, raise `mobile.minBuild` in
   `app.config.ts` and deploy the web app so older installed shells show
   `<ShellUpdate />`.
