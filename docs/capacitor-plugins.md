# Capacitor plugins

Each folder in `capacitor/` is one device capability that works the same in
a PWA, a Capacitor Android app and a Capacitor iOS app. Why it is built this
way is [ADR 0018](./adr/0018-a-device-capability-is-one-effect-service-capacitor-picks-the-code.md).
This page is the shape of one, and the steps to add another.

## How a call reaches the code that does the work

```text
App code ── yield* BackgroundDownload ──► Effect Service (src/service)
                                              │  wraps registerPlugin('BackgroundDownload')
                                              ▼
                                     Capacitor picks the implementation
             ┌────────────────────────────────┼──────────────────────────────┐
     browser / PWA                     Android app                       iOS app
   src/web/page (WebPlugin)      android/ (Java, Capacitor)       ios/Sources (Swift)
     │   shared store                 system service                  system service
     ▼   (IndexedDB, caches)       (DownloadManager,              (background URLSession)
   src/web/worker ◄── pwa({ plugins }) WorkManager)
   (service worker)
```

The app provides the same Layer on every platform:

```ts
Layer.mergeAll(BackgroundDownload.layer, BackgroundSync.layer);
```

and, for the web half, names each worker plugin once in its Vite config:

```ts
app({
  pwa: {
    plugins: [
      '@kestack/capacitor-background-download/worker',
      '@kestack/capacitor-background-sync/worker',
    ],
  },
});
```

On iOS the app forwards background `URLSession` events to the plugins in
`AppDelegate` (each package's README has the lines). Android needs nothing.

The Android and iOS apps load the live site (`server.url`), as a browser
does, rather than a bundled copy: the same origin, cookies and service
worker everywhere, and Capacitor's bridge gives the live page the plugins
([ADR 0019](./adr/0019-a-native-app-loads-the-live-site.md)). So a plugin
answers a page on `https://` in the apps too. A capability with nothing to
do in a service worker, such as `@kestack/capacitor-auth-session`, has no
`./worker` export.

## The shape of a package

```text
capacitor/<capability>/
├── src/
│   ├── plugin/     the raw Capacitor interface: method names, JSON shapes, the plugin name
│   ├── service/    the Effect Service, its errors, and the bridge that calls the plugin
│   └── web/
│       ├── page/   the WebPlugin a browser runs
│       ├── worker/ the service-worker plugin (default export), for `./worker`, when it has one
│       └── <store> what page and worker share: IndexedDB, Cache Storage, a BroadcastChannel
├── ios/Sources/<Name>Plugin/   Swift: CAPPlugin + CAPBridgedPlugin
├── android/                    Java under app.kestack.capacitor.<capability>
├── Package.swift               SPM, so `cap sync` adds it to the iOS app
└── docs/platforms.md           what each platform guarantees, and where it stops
```

- `src/service` and `src/web` both use `src/plugin`; nothing else crosses.
  The Service loads `src/web/page` lazily, through `registerPlugin`'s `web`
  loader, so a native app never downloads the web code.
- `src/web/worker` must not import `@capacitor/core` or touch `window`: it
  runs in the service worker.
- Native code keeps its own state on disk. The WebView may not exist when
  the system wakes the app.
- `package.json` has `"capacitor": { "ios": { "src": "ios" }, "android":
  { "src": "android" } }`, so `cap sync` finds the native halves.

## The Service's contract

Every capability's Service has the same verbs where they apply:

| Member              | What it does                                                                            |
| ------------------- | --------------------------------------------------------------------------------------- |
| `support`           | What this platform can do: for background work, whether it goes on with the app closed. |
| `start` / `enqueue` | Takes a durable description with a caller-chosen id; `Exists` if the id is taken.       |
| `get`, `list`       | Read the records, from disk.                                                            |
| `cancel` / `remove` | Stop it, and forget it with anything it stored.                                         |
| `changes`           | A Stream of every change, from any tab, the worker or native code.                      |

Errors are one tagged error per package with a `reason`
(`Exists`, `NotFound`, `Failed`, and `Unsupported` where a platform cannot).

## Adding a capability

1. Copy the shape above into `capacitor/<capability>` and add the package
   to a changeset (`patch`).
2. Write `src/plugin` first: the JSON the three implementations agree on.
3. Write the Service and its tests against a fake plugin.
4. Write the web half with fakes for the browser APIs (see the
   background packages' `tests/fakes.ts`), then the worker plugin if it
   needs one.
5. Write the native halves. Check them by building `apps/hybrid`:
   `pnpm native`, then `pnpm android:apk` and `pnpm ios:sim`. The apps
   load the site from `HYBRID_URL`, so deploy the web half first (a PR's
   preview) and point them at it.
6. Add a page and self-test cases to `apps/hybrid`, and run the self-test
   in a browser, the Android app and the iOS app.

## Testing on devices

`apps/hybrid`'s Self-test page runs every case against the real API Worker
and posts a report to `/reports`. Open `/self-test?auto=1&run=<id>` to
start it without a tap:

- **Desktop Chrome**: the page directly, or Playwright.
- **Android**: a debug build's WebView, and Chrome, are reachable over
  `adb forward tcp:<port> localabstract:webview_devtools_remote_<pid>`
  (Chrome: `chrome_devtools_remote`) with the DevTools protocol.
- **iOS Simulator**: `ios_webkit_debug_proxy` against the simulator's
  `webinspectord_sim.socket`; set `location.href` and read `/reports`.
