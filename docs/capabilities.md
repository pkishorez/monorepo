# Capabilities and shells

A kestack app is one website at one URL. It works fully in a browser, and
offline through its service worker. A **shell** is a native window that
loads that same URL: iOS and Android through Capacitor
([`@kestack/mobile-shell`](../shells/mobile)), the desktop through Electron
([`@kestack/desktop-shell`](../shells/desktop)). A **capability** is an
Effect service, such as `BackgroundDownload` or `AuthSession`, that works
everywhere and that a shell can do better. Why it is built this way is
[ADR 0018](./adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
and [ADR 0019](./adr/0019-a-native-app-loads-the-live-site.md).

## What an app writes

Pages, APIs, a list of capabilities (its dependencies) and, to ship shells,
one `shell.config.ts`:

```ts
// shell.config.ts
import { defineShell } from '@kestack/web-platform/shell/config';

export default defineShell({
  id: 'app.example.notes', // bundle id, application id, desktop id, and the sign-in scheme
  name: 'Notes',
  url: 'https://notes.example.app',
  build: 3, // the build the next shells are made with
  minBuild: 2, // the oldest shell the live site works with
});
```

```ts
// app.tsx: the services, nothing about platforms
layer: Layer.mergeAll(
  Api.layer,
  BackgroundDownload.layer,
  accounts({ url: import.meta.env.VITE_AUTH_URL, shell }),
),

// the layout: says when an installed shell is older than minBuild
<ShellUpdate shell={shell} />
```

```sh
pnpm kestack-mobile sync     # iOS and Android, after `cap add ios` / `cap add android`
pnpm kestack-desktop dev     # the desktop app, run with Electron
pnpm kestack-desktop package # the desktop app a person installs
```

Every shell loads `--url`, else `SHELL_URL`, else the config's `url`.

## How a call reaches the code that does the work

```text
App code ── yield* BackgroundDownload ──► Effect Service (src/service)
                                              │  plugin('BackgroundDownload', { web })
                                              ▼              from web-platform/capabilities
                                   the platform picks the version
     ┌──────────────────────┬─────────────────┴──────┬────────────────────────┐
 browser / PWA          Android app               iOS app               desktop app
 src/web/page        android/ (Java)        ios/Sources (Swift)     src/desktop (TS)
   │ shared store    through Capacitor's    through Capacitor's     Electron main process,
   ▼ (IndexedDB)       bridge                 bridge                through kestackShell
 src/web/worker
 (service worker)
```

- `platform()` tells the four apart from what each shell puts in the page
  before any script runs. Nothing of Capacitor or Electron is imported to
  tell.
- `plugin()` is made once per name. A shell with no version of a plugin
  gets the web one, so a capability need not have every half.
- Errors keep their `code` on every platform: a native rejection, a
  desktop answer and a web `PluginError` all reach the service the same
  way.

## The shape of a package

```text
capabilities/<capability>/
├── src/
│   ├── plugin/     the contract: method names, JSON shapes, the plugin name
│   ├── service/    the Effect Service, its errors, and the bridge over any plugin   → "."
│   ├── web/
│   │   ├── page/   the web version a browser runs
│   │   ├── worker/ the service-worker half (default export), when it has one         → "./worker"
│   │   └── <store> what page and worker share: IndexedDB, Cache Storage, a BroadcastChannel
│   └── desktop/    the desktop version, run in Electron's main process, when it has one → "./desktop"
├── ios/Sources/<Name>Plugin/   Swift: CAPPlugin + CAPBridgedPlugin
├── android/                    Java under app.kestack.capacitor.<capability>
├── Package.swift               SPM, so `cap sync` adds it to the iOS app
└── docs/platforms.md           what each platform guarantees, and where it stops
```

`package.json` names the halves so nobody else has to:

```json
"capacitor": { "ios": { "src": "ios" }, "android": { "src": "android" } },
"kestack": { "capability": { "worker": "./worker", "desktop": "./desktop" } }
```

- `src/service`, `src/web` and `src/desktop` each use `src/plugin`; nothing
  else crosses.
- `src/web/worker` must not import `@capacitor/core` or touch `window`: it
  runs in the service worker.
- `src/desktop` default-exports `desktopPlugin(name, (context) => methods)`
  from `@kestack/desktop-shell`. It is Node and Electron, never in the
  page. `context` has the app's `shell`, a `dataDir` of its own, `emit`
  for the page's listeners, `onOpenUrl` for the app's scheme and `focus`.
- Native and desktop code keep their own state on disk: the page may not
  exist when the work finishes.

## The Service's contract

Every capability's Service has the same verbs where they apply:

| Member              | What it does                                                                            |
| ------------------- | --------------------------------------------------------------------------------------- |
| `support`           | What this platform can do: for background work, whether it goes on with the app closed. |
| `start` / `enqueue` | Takes a durable description with a caller-chosen id; `Exists` if the id is taken.       |
| `get`, `list`       | Read the records, from disk.                                                            |
| `cancel` / `remove` | Stop it, and forget it with anything it stored.                                         |
| `changes`           | A Stream of every change, from any tab, the worker, native or desktop code.             |

Errors are one tagged error per package with a `reason`
(`Exists`, `NotFound`, `Failed`, and `Unsupported` where a platform cannot).

## Adding a capability

1. Copy the shape above into `capabilities/<capability>` and add the
   package to a changeset (`patch`).
2. Write `src/plugin` first: the JSON every version agrees on.
3. Write the Service over `plugin()`, and its tests against a fake plugin.
4. Write the web version with fakes for the browser APIs (see the
   background packages' `tests/fakes.ts`), then the worker half if it
   needs one.
5. Write the versions a shell does better: Swift and Java for iOS and
   Android, `src/desktop` for the desktop. A desktop-only capability (a
   tray, a global shortcut) has a web version that says it is not
   supported, and a desktop one.
6. Check them in `apps/hybrid` against the dev server (`pnpm dev`):
   `pnpm dev:mobile`, then `pnpm ios:sim`; `pnpm dev:desktop`. For the
   Android emulator and devices, deploy the web half first (a PR's
   preview) and point `pnpm mobile` at it with `SHELL_URL`.
7. Add a page and self-test cases to `apps/hybrid`, and run the self-test
   in a browser, the Android app, the iOS app and the desktop app.

## Testing on devices

`apps/hybrid`'s Self-test page runs every case against the real API Worker
and posts a report to `/reports`. Open `/self-test?auto=1&run=<id>` to
start it without a tap:

- **Desktop Chrome**: the page directly, or Playwright.
- **Desktop app**: Playwright's `_electron.launch` with the Electron binary
  and `apps/hybrid/.shell/desktop`.
- **Android**: a debug build's WebView, and Chrome, are reachable over
  `adb forward tcp:<port> localabstract:webview_devtools_remote_<pid>`
  (Chrome: `chrome_devtools_remote`) with the DevTools protocol.
- **iOS Simulator**: `ios_webkit_debug_proxy` against the simulator's
  `webinspectord_sim.socket`; set `location.href` and read `/reports`.
