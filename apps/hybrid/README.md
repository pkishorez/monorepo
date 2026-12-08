# hybrid

One app, three shells: a PWA, a Capacitor Android app and a Capacitor iOS app, each showing background downloads and background sync through the same Effect services, published at hybrid.kishore.app.

## Big picture

Hybrid is the proving ground for two Capacitor packages:
[`@kestack/capacitor-background-download`](../../capacitor/background-download)
and [`@kestack/capacitor-background-sync`](../../capacitor/background-sync).
Each is one Effect service whose Capacitor plugin picks the code that does
the work: Background Fetch and Background Sync in the service worker of a
PWA, `DownloadManager` and WorkManager on Android, background `URLSession`s
on iOS. The pages never ask which; they call `BackgroundDownload` and
`BackgroundSync` and read their `changes`.

It is a Kabuki Start app shaped like [`kabuki-start`](../kabuki-start),
with no sign-in. Four pages, in a sidebar laid out like the docs'.
**Overview** (`/`) shows where the app runs (Capacitor's platform, and
whether the PWA is installed), each service's `support`, and what runs
where. **Downloads** (`/downloads`) starts a 5, 50 or 200 MB download, at
full speed or throttled, shows its progress live, cancels or removes it,
opens the finished file from its `src`, and checks its length and SHA-256
against the server's. **Sync** (`/sync`) puts a note in the outbox as a
POST; switches make the server refuse the first tries with 503 (retried)
or 400 (given up), and beside the outbox is what the server received, by
Idempotency-Key, with any duplicates it dropped. **Self-test**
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

The native shells in `android/` and `ios/` bundle the built site (every
page is prerendered into `dist/client`), so they run the same pages as the
PWA, open without the network, and serve downloaded files from their own
origin. Capacitor bridges the plugins to their native code. The pages call
the API Worker the build was given.

## Usage

### Find your way around

```
src/
  shared/pages/        both sides: one file per page (self-test/ a folder: the page and its suite); records/ the Schemas the pages keep of each service; pages.ts the root page and the router
  client/
    app.tsx            Start.app: the router, the root View, the Document with devtools around it, and the browser's Layer (the API client, BackgroundDownload.layer, BackgroundSync.layer)
    views/             one View per page; views.tsx draws the root page
    components/        the layout with its sidebar, page intro, devtools, theme
  apis/api/            the API Worker: worker.server.ts and its files/, outbox/ and reports/; api.ts is the browser's client
  infra/               the site, the API Worker, its D1 database and their domains, declared with Alchemy
android/, ios/         the Capacitor shells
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

`pnpm native` builds the site against an API Worker and copies it, with
the plugins, into both native projects. The API is
`https://api-hybrid.kishore.app` unless `HYBRID_API_URL` names a PR's:

```bash
HYBRID_API_URL=https://pr12-api-hybrid.kishore.app pnpm --filter hybrid native
```

`HYBRID_URL`, when set, makes the apps load that live site instead of the
bundle: quick for a dev server, but a downloaded file then opens only on
Android.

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
