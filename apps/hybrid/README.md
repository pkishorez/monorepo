# hybrid

One app on the web and in three shells (Android, iOS and desktop) on the same live site, showing background downloads, background sync and sign-in through the same Effect services, published at hybrid.kishore.app.

## Big picture

Hybrid is the proving ground for plugins and shells
([docs/plugins.md](../../docs/plugins.md)):
[`@kestack/plugin-background-download`](../../platform/plugins/background-download),
[`@kestack/plugin-background-sync`](../../platform/plugins/background-sync)
and [`@kestack/plugin-auth-session`](../../platform/plugins/auth-session).
Each is one Effect service, and the platform picks the code that does the
work: Background Fetch and Background Sync in the service worker of a PWA,
`DownloadManager` and WorkManager on Android, background `URLSession`s on
iOS, the Electron main process on desktop. The pages never ask which; they
call `BackgroundDownload` and `BackgroundSync` and read their `changes`.

It is a Kabuki Start app on the Web Platform,
signed in through the Auth Worker with the Account Switcher in its header.
Five pages, in a sidebar laid out like the docs'.
**Overview** (`/`) shows where the app runs (`web`, `ios`, `android` or
`desktop`, and whether the PWA is installed), each service's `support`, and what runs
where. **Downloads** (`/downloads`) starts a 5, 50 or 200 MB download, at
full speed or throttled, shows its progress live, cancels or removes it,
opens the finished file from its `src`, and checks its length and SHA-256
against the server's. **Sync** (`/sync`) puts a note in the outbox as a
POST; switches make the server refuse the first tries with 503 (retried)
or 400 (given up), and beside the outbox is what the server received, by
Idempotency-Key, with any duplicates it dropped. **Auth** (`/auth`) signs
in with Google and shows the API Worker's `/whoami` in an iframe on its own
origin, signed in by the same cookie with nothing passed to it. **Self-test**
(`/self-test`) runs a scripted suite against the real services and posts
its report to the API Worker; `/self-test?auto=1&run=<id>` starts it as
the page opens, so a script can drive an emulator or a simulator and read
the report back from `GET /reports`.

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
page a session of its own (auth-session's `accounts({ url, shell })`). When
the site needs a newer app build than the one installed (`minBuild`), every
page says to update it (web-platform's `ShellUpdate`).

How the code is split, which folder may use which, what the code cannot say,
and where a change goes, is in [docs/story.md](./docs/story.md).

## Usage

### Find your way around

```
src/
  app.tsx              Start.app: the mounted Routes, the Document with devtools around it, and the browser's Layer (the API client, the plugins' services, the Accounts)
  pages/               what each page does: one Actor per page (self-test/ a folder: the Actor and its suite); routes.ts every URL, title and description; pages.ts the root Actor
    shared/            records/ the Schemas the pages keep of each service
  client/
    views/             one View per page; views.tsx draws the root Actor and mounts every page on its Route
      shared/          the layout with its sidebar, Account Switcher and update notice, cards, devtools, theme; docs/ the help text of each feature
  api/                 the API Worker: worker.server.ts and its files/, outbox/, reports/ and whoami/; api.ts is the browser's client
  infra/               the site, the API Worker, its D1 database and their domains, declared with Alchemy
app.config.ts          what the app is: id, name, URL, and each native app's build and minBuild
android/, ios/         the Capacitor projects; `pnpm mobile` keeps them in step with app.config.ts
```

The PWA's worker starts each plugin's worker half on its own: the
plugins in `package.json` are all it takes.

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
to Portless as `https://api-hybrid.kishore.computer`. Background Fetch
and Background Sync need a secure origin and an installed service worker,
which Portless's HTTPS gives; Chrome has both, Safari and Firefox fall back
to work that runs only while the page is open, as Overview says.

### Build the desktop app

`pnpm dev:desktop` builds the desktop app and runs it with Electron on
the dev server, so run `pnpm dev` first. `pnpm desktop:package` makes
`Hybrid.app` in `.shell/desktop-app`, registered for the app's scheme so
the browser's sign-in comes back to it; it loads
`https://hybrid.kishore.app` unless `SHELL_URL` names another site, such
as a PR's preview:

```bash
SHELL_URL=https://pr12-hybrid.kestack.dev pnpm --filter hybrid desktop:package
```

If Electron says it failed to install, run `pnpm rebuild electron` once.

### Build the Android and iOS apps

`pnpm mobile` points both shells at a live site and syncs every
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
(`pnpm mobile` stamps it on both projects, and the desktop build carries
it), then raise `minBuild` once that build is out, so older apps say to
update. Sign-in in a shell needs the Auth Worker to list the shells'
scheme, `app.kishore.hybrid`, in `nativeSchemes`.

**Android.** With the Android SDK installed (Android Studio puts it at
`~/Library/Android/sdk`):

```bash
export ANDROID_HOME=~/Library/Android/sdk
pnpm --filter hybrid android:apk
adb install -r apps/hybrid/android/app/build/outputs/apk/debug/app-debug.apk
```

**iOS simulator.** With Xcode installed, this builds without signing into
`ios/build`:

```bash
pnpm --filter hybrid ios:sim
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

Background downloads and uploads go on after the app is
closed; to watch a background download finish, start a large throttled one
and leave the app.

To run the self-test on a device, open Self-test in the sidebar and tap
Run, then read the report from the API Worker's `GET /reports`. How the
self-test is driven on emulators and simulators without a tap is in
[docs/plugins.md](../../docs/plugins.md#testing-on-devices).

### Deploy

```bash
pnpm --filter hybrid deploy        # your own stage, at its workers.dev URLs
```

`.github/workflows/release.yml` calls `deploy-hybrid.yml` to deploy `staging` from `main`, at
`https://hybrid.kestack.dev`, and a `pr<N>` stage for each pull request, at
`https://pr<N>-hybrid.kestack.dev`; `cleanup-hybrid.yml` destroys it once the
pull request closes. Production, at `https://hybrid.kishore.app`, ships
with a release: see [docs/ci.md](../../docs/ci.md#staging-and-production).
