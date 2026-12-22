# hybrid

One app on the web and in three shells (Android, iOS and desktop) on the same live site, published at hybrid.kishore.app.

## Big picture

Hybrid is the proving ground for plugins and shells
([docs/plugins.md](../../docs/plugins.md)). Its plugins are parked in
[deprecated/](../../deprecated/README.md) while each is rewritten; each
comes back here, with its page, once its API is agreed.

It is a Kabuki Start app on the Web Platform, signed in through the Auth
Worker with the Account Switcher in its header. Three pages, in a sidebar
laid out like the docs'. **Overview** (`/`) shows where the app runs
(`web`, `ios`, `android` or `desktop`, and whether the PWA is installed).
**Updates** (`/updates`) shows the version running, when it was built and
downloaded, and checks for, downloads and switches to a new one. **Auth**
(`/auth`) signs in with Google and shows the API Worker's `/whoami` in an
iframe on its own origin, signed in by the same cookie with nothing passed
to it. Sign-in leaves the page and comes back, so it works in a browser;
inside the shells it waits for the sign-in plugin to return.

Beside the site is one API Worker, at `api-hybrid.kishore.app`
(`pr<N>-api-hybrid.kestack.dev` on a PR's stage), open to any origin, with
a D1 database for what it received:

| Endpoint                            | What it does                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /files/:bytes?kbps=&name=`     | That many made-up bytes, the same every time, with Content-Length and Range, slowed to `kbps` kilobits a second if set. |
| `GET /files/:bytes/sha256`          | Their SHA-256, as hex.                                                                                                  |
| `POST /sync?fail=N&status=503\|400` | One try of an outbox job, by its Idempotency-Key: refused for the key's first N tries, then accepted and counted.       |
| `GET /sync`, `DELETE /sync`         | Every key received, with its attempts and deliveries; or forget them all.                                               |
| `POST /reports`, `GET /reports`     | A self-test run `{ runId, platform, userAgent, results }`; the latest 50.                                               |
| `GET /whoami`                       | A small page naming who the Auth Worker's cookie belongs to, for the Auth page's iframe.                                |

The shells are described once, in `app.config.ts`: the Android and iOS
apps in `android/` and `ios/` ([`@kestack/mobile-platform`](../../platform/mobile-platform))
and the desktop app ([`@kestack/desktop-platform`](../../platform/desktop-platform)). Each
loads the live site, as a browser does
([ADR 0019](../../docs/adr/0019-a-native-app-loads-the-live-site.md)): the
same origin, so the same cookies and the same service worker, which keeps
them working offline after the first launch and brings every deploy to
them as to the PWA. Google refuses to sign in inside a web view, so in any
shell sign-in opens the system's sign-in sheet or browser and hands the
page a session of its own; that waits for the sign-in plugin to return.
The Updates page asks the store first (`@kestack/plugin-app-update`), then
the site, and offers a newer site only when the app's plugins fit it.

How the code is split, which folder may use which, what the code cannot say,
and where a change goes, is in [docs/story.md](./docs/story.md).

## Usage

### Find your way around

```
src/
  app.tsx              Start.app: the mounted Routes, the Document with devtools around it, and the browser's Layer (the API client, Updates, the Accounts)
  pages/               what each page does: one Actor per page; routes.ts every URL, title and description; pages.ts the root Actor
    shared/            records/ the Schemas the pages keep
  client/
    views/             one View per page; views.tsx draws the root Actor and mounts every page on its Route
      shared/          the layout with its sidebar, Account Switcher and update notice, cards, devtools, theme; docs/ the help text of sign-in
  api/                 the API Worker: worker.server.ts and its files/, outbox/, reports/ and whoami/; api.ts is the browser's client
  infra/               the site, the API Worker, its D1 database and their domains, declared with Alchemy
app.config.ts          what the app is: id, name, URL, and each native app's build
android/, ios/         the Capacitor projects; `pnpm sync:mobile` keeps them in step with app.config.ts
```

### Run locally

```bash
pnpm --filter hybrid dev     # alchemy dev through Portless
pnpm --filter hybrid lint    # vp check, tsc and monoverse lint
pnpm --filter hybrid test    # the API Worker's files answered in-process, and the Routes
pnpm --filter hybrid build   # every page, the App Shell, the assets and the PWA -> dist
```

`pnpm dev` serves the site at `https://hybrid.kishore.computer`
(`portless.json`; a worktree's branch is put in front, as
`https://hybrid.hybrid.kishore.computer`) and the API Worker on port 4591, which the script names
to Portless as `https://api-hybrid.kishore.computer`. The service worker
needs a secure origin, which Portless's HTTPS gives.

### Build the desktop app

`pnpm dev:desktop` builds the desktop app and runs it with Electron on
the dev server, so run `pnpm dev` first. `pnpm package:desktop` makes
`Hybrid.app` in `.shell/desktop-app`, registered for the app's scheme so
the browser's sign-in comes back to it; it loads
`https://hybrid.kishore.app` unless `SHELL_URL` names another site, such
as a PR's preview:

```bash
SHELL_URL=https://pr12-hybrid.kestack.dev pnpm --filter hybrid package:desktop
```

If Electron says it failed to install, run `pnpm rebuild electron` once.

### Build the Android and iOS apps

`pnpm sync:mobile` points both shells at a live site and syncs every
plugin's native half into them. The site is `https://hybrid.kishore.app`
unless `SHELL_URL` names another, such as a PR's preview; its pages call
the API Worker and Auth Worker that site was deployed with:

```bash
SHELL_URL=https://pr12-hybrid.kestack.dev pnpm --filter hybrid mobile
```

`pnpm dev:mobile` points them at the dev server instead, at its Portless
URL, so run `pnpm dev` first. Only the iOS simulator reaches it, as it
shares the Mac's network; trust Portless's certificate in it once:

```bash
xcrun simctl keychain booted add-root-cert ~/.portless/ca.pem
```

A native change ships in a new build: raise `build` in `app.config.ts`'s `mobile` or `desktop` part
(`pnpm sync:mobile` stamps it on both projects, and the desktop build carries
it), and raise the version of each plugin it changes, so older apps ask for
the store's newer app instead of a site they cannot run. Sign-in in a shell needs the Auth Worker to list the shells'
scheme, `app.kishore.hybrid`, in `nativeSchemes`.

**Android.** With the Android SDK installed (Android Studio puts it at
`~/Library/Android/sdk`):

```bash
export ANDROID_HOME=~/Library/Android/sdk
pnpm --filter hybrid build:android
adb install -r apps/hybrid/android/app/build/outputs/apk/debug/app-debug.apk
```

**iOS simulator.** With Xcode installed, this builds without signing into
`ios/build`:

```bash
pnpm --filter hybrid build:ios
xcrun simctl install booted apps/hybrid/ios/build/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch booted app.kishore.hybrid
```

**iOS device.** Open `ios/App/App.xcodeproj` in Xcode, pick the App
target, and under Signing & Capabilities choose your own team (and a
bundle identifier of your own if `app.kishore.hybrid` is taken), then run
it on the device. Or build it unsigned and let a sideloading tool sign it
with your Apple ID:

```bash
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -sdk iphoneos -derivedDataPath ios/build-device CODE_SIGNING_ALLOWED=NO build
mkdir -p Payload && cp -R ios/build-device/Build/Products/Release-iphoneos/App.app Payload/
zip -qr artifacts/hybrid-ios-unsigned.ipa Payload && rm -rf Payload
```

### Deploy

```bash
pnpm --filter hybrid deploy        # your own stage, at its workers.dev URLs
```

`.github/workflows/release.yml` calls `deploy-hybrid.yml` to deploy `staging` from `main`, at
`https://hybrid.kestack.dev`, and a `pr<N>` stage for each pull request, at
`https://pr<N>-hybrid.kestack.dev`; `cleanup-hybrid.yml` destroys it once the
pull request closes. Production, at `https://hybrid.kishore.app`, ships
with a release: see [docs/ci.md](../../docs/ci.md#staging-and-production).
