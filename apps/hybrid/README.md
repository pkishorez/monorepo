# hybrid

One app, three shells: a PWA, an Android app and an iOS app on the same live site, showing background downloads, background sync and sign-in through the same Effect services, published at hybrid.kishore.app.

## Big picture

Hybrid is the proving ground for the Capacitor packages:
[`@kestack/capability-background-download`](../../capabilities/background-download),
[`@kestack/capability-background-sync`](../../capabilities/background-sync)
and [`@kestack/capability-auth-session`](../../capabilities/auth-session).
Each is one Effect service whose Capacitor plugin picks the code that does
the work: Background Fetch and Background Sync in the service worker of a
PWA, `DownloadManager` and WorkManager on Android, background `URLSession`s
on iOS. The pages never ask which; they call `BackgroundDownload` and
`BackgroundSync` and read their `changes`.

It is a Kabuki Start app shaped like [`kabuki-start`](../kabuki-start),
signed in through the Auth Worker with the Account Switcher in its header.
Five pages, in a sidebar laid out like the docs'.
**Overview** (`/`) shows where the app runs (Capacitor's platform, and
whether the PWA is installed), each service's `support`, and what runs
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
(`pr<N>-api-hybrid.kishore.app` on a PR's stage), open to any origin, with
a D1 database for what it received:

| Endpoint                            | What it does                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /files/:bytes?kbps=&name=`     | That many made-up bytes, the same every time, with Content-Length and Range, slowed to `kbps` kilobits a second if set. |
| `GET /files/:bytes/sha256`          | Their SHA-256, as hex.                                                                                                  |
| `POST /sync?fail=N&status=503\|400` | One try of an outbox job, by its Idempotency-Key: refused for the key's first N tries, then accepted and counted.       |
| `GET /sync`, `DELETE /sync`         | Every key received, with its attempts and deliveries; or forget them all.                                               |
| `POST /reports`, `GET /reports`     | A self-test run `{ runId, platform, userAgent, results }`; the latest 50.                                               |
| `GET /whoami`                       | A small page naming who the Auth Worker's cookie belongs to, for the Auth page's iframe.                                |

The native shells in `android/` and `ios/` load the live site, as a
browser does ([ADR 0019](../../docs/adr/0019-a-native-app-loads-the-live-site.md)):
the same origin, so the same cookies and the same service worker, which
keeps them working offline after the first launch and brings every deploy
to them as to the PWA. Capacitor's bridge gives the live page the plugins.
Google refuses to sign in inside a web view, so in the apps sign-in opens
the system's sign-in sheet and hands the web view a session of its own
(auth-toolkit's `browser({ sheet })`). When the site needs a newer app
build than the one installed, every page says to update it.

## Usage

### Find your way around

```
src/
  shared/pages/        both sides: one file per page (self-test/ a folder: the page and its suite); records/ the Schemas the pages keep of each service; pages.ts the root page and the router
  client/
    app.tsx            Start.app: the router, the root View, the Document with devtools around it, and the browser's Layer (the API client, the two background services, Accounts with the sign-in sheet)
    views/             one View per page; views.tsx draws the root page
    components/        the layout with its sidebar and Account Switcher, page intro, devtools, theme, the update notice
  apis/api/            the API Worker: worker.server.ts and its files/, outbox/, reports/ and whoami/; api.ts is the browser's client
  infra/               the site, the API Worker, its D1 database and their domains, declared with Alchemy
android/, ios/         the Capacitor shells
native/                what the shells carry: the page shown when the first launch is offline
```

`vite.config.ts` adds both packages' service worker plugins to the PWA:
`app({ name: 'Hybrid', platform: cloudflare(), app: 'src/client/app', pwa: { plugins: [...] } })`.

### Run locally

```bash
pnpm --filter hybrid dev     # alchemy dev through Portless
pnpm --filter hybrid lint    # tsc --noEmit + laymos lint
pnpm --filter hybrid test    # the API Worker's files answered in-process
pnpm --filter hybrid build   # client and Worker -> dist/client, dist/ssr
```

`pnpm dev` serves the site at `https://hybrid.kishore.computer`
(`portless.json`; a worktree's branch is put in front, as
`https://hybrid.hybrid.kishore.computer`) and the API Worker on port 4591, which the script names
to Portless as `https://api-hybrid.kishore.computer`. Background Fetch
and Background Sync need a secure origin and an installed service worker,
which Portless's HTTPS gives; Chrome has both, Safari and Firefox fall back
to work that runs only while the page is open, as Overview says.

### Build the Android and iOS apps

`pnpm native` points both shells at a live site and syncs the plugins into
them. The site is `https://hybrid.kishore.app` unless `HYBRID_URL` names
another, such as a PR's preview; its pages call the API Worker and Auth
Worker that site was deployed with:

```bash
HYBRID_URL=https://pr12-hybrid.kishore.app pnpm --filter hybrid native
```

A native change ships in a new build: raise the build number (iOS
`CURRENT_PROJECT_VERSION`, Android `versionCode`) and the site's
`NATIVE_BUILD` in `src/client/components/update-app.tsx` together, so
older apps say to update. Native sign-in needs the Auth Worker to list the
apps' scheme, `app.kishore.hybrid`, in `nativeSchemes`.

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
[docs/capacitor-plugins.md](../../docs/capacitor-plugins.md#testing-on-devices).

### Deploy

```bash
pnpm --filter hybrid deploy        # your own stage, at its workers.dev URLs
pnpm --filter hybrid deploy:prod   # hybrid.kishore.app; CI does this from main
```

`.github/workflows/deploy-hybrid.yml` deploys `prod` from `main` and a
`pr<N>` stage for each pull request, at `https://pr<N>-hybrid.kishore.app`;
`cleanup-hybrid.yml` destroys it once the pull request closes.
