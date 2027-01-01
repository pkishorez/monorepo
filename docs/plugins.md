# Plugins and shells

A kestack app is one website at one URL. It works fully in a browser, and
offline through its service worker. A **shell** is a native window that
carries a copy of that website and keeps it up to date
([ADR 0031](./adr/0031-a-native-app-updates-its-own-copy-of-the-website.md)):
iOS and Android through Capacitor
([`@kestack/mobile-platform`](../platform/mobile-platform)), the desktop through Electron
([`@kestack/desktop-platform`](../platform/desktop-platform)). A **plugin** is an
Effect service, such as `BackgroundDownload` or `Accounts`, that works
everywhere and that a shell can do better. Why it is built this way is
[ADR 0018](./adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
and [ADR 0027](./adr/0027-a-native-app-carries-its-own-bundle.md).

Every plugin named here except Accounts, Downloads, Haptics, Voice, AppUpdate and WebUpdate is parked in [deprecated/](../deprecated/README.md)
while it is rewritten, one at a time; the paths below are where each
returns.

## What an app writes

Pages, APIs, a list of plugins (its dependencies) and, to ship shells,
one `app.config.ts`:

```ts
// app.config.ts
import { defineDesktop } from '@kestack/desktop-platform/config';
import { defineMobile } from '@kestack/mobile-platform/config';
import { defineApp } from '@kestack/web-platform/config';

export default defineApp({
  id: 'app.example.notes', // bundle id, application id, desktop id, and the sign-in scheme
  name: 'Notes',
  url: 'https://notes.example.app',
  mobile: defineMobile({ build: 3 }), // the build the next apps are made with
  desktop: defineDesktop({ build: 1 }),
});
```

```ts
// app.tsx: the services, nothing about platforms
layer: Layer.mergeAll(
  Api.layer,
  BackgroundDownload.layer,
  accounts({ url: import.meta.env.VITE_AUTH_URL, app: config }),
  WebUpdate.layer,
  AppUpdate.layer, // the app asks the store and the website in its own order
),
```

```sh
pnpm kestack-mobile init     # first time: cap add ios/android, patch native files, sync
pnpm kestack-mobile patch    # idempotently add sign-in scheme & permissions
pnpm kestack-mobile sync     # copy the built website, validate, stamp build, run cap sync
pnpm kestack-desktop dev     # the desktop app, run with Electron
pnpm kestack-desktop package # the desktop app a person installs
```

Every shell loads `--url`, else `SHELL_URL`, else the config's `url`.

## How a call reaches the code that does the work

```text
App code ── yield* BackgroundDownload ──► Effect Service (src/service)
                                              │  nativePlugin('BackgroundDownload')
                                              ▼              from web-platform/plugins
                                   the shell's half, or none: the web's
     ┌──────────────────────┬─────────────────┴──────┬────────────────────────┐
 browser / PWA          Android app               iOS app               desktop app
 service/browser     android/ (Java)        ios/Sources (Swift)     src/desktop (TS)
   │ shared store    through Capacitor's    through Capacitor's     Electron main process,
   ▼ (IndexedDB)       bridge                 bridge                through kestackShell
 browser/background
 (service worker)
```

- `platform()` is where the page runs, one tagged union, from what each
  shell puts in the page before any script runs: `IosApp`, `AndroidApp`,
  `DesktopApp` with its `os`, or a `Pwa` or a `Browser` tab with its
  `device`. Nothing of Capacitor or Electron is imported to tell.
- `nativePlugin()` gives the shell's own half, made once per name, or
  none. With none, the Service does the work in the page, or answers
  `Unavailable`, so a plugin need not have every half.
- Errors keep their `code` on every platform: a native rejection, a
  desktop answer and a web `PluginError` all reach the service the same
  way.

## The shape of a package

```text
platform/plugins/<plugin>/
├── src/
│   ├── contract/           what every version must be able to do: types, errors, the plugin's name
│   ├── service/            the Effect Service an app calls; picks the version                   → "."
│   │   └── browser/        how to do it in a browser, loaded only there
│   │       ├── background/ runs after the page is closed, in the service worker, when it has one → "./worker"
│   │       └── <store>/    what the page and background share: IndexedDB, Cache Storage, a BroadcastChannel
│   ├── desktop/            the desktop version, in Electron's main process, when it has one     → "./desktop"
│   └── shared/             pure functions several parts use, when there are any
├── ios/Sources/<Name>Plugin/   Swift: CAPPlugin + CAPBridgedPlugin
├── android/                    Java under app.kestack.capacitor.<plugin>
├── Package.swift               SPM, so `cap sync` adds it to the iOS app
├── monoverse.json              the rules below, checked by `monoverse lint`
├── docs/platforms.md           what each platform guarantees, and where it stops
└── docs/story.md               what each part does, its doors, and where a change goes
```

`package.json` names the halves so nobody else has to:

```json
"capacitor": { "ios": { "src": "ios" }, "android": { "src": "android" } },
"kestack": { "plugin": { "worker": "./worker", "desktop": "./desktop" } }
```

Which part may use which, checked by [Monoverse](../devtools/monoverse):

- A part uses the parts below it, and `contract/` and `shared/`, which are
  open to every part. `service/` and `desktop/` never use each other.
- `contract/` holds types, error classes and the plugin's name, and no
  function. A function only one part uses lives in that part; one several
  use goes in `shared/`.
- `service/` loads `browser/` with `import()`, so a page downloads it
  only where it runs.
- `browser/background/` and the page share the `<store>/`, so it is a door,
  named in `monoverse.json` with its reason: the only one a plugin needs.
- `browser/background/` must not import `@capacitor/core` or touch
  `window`: it runs in the service worker.
- `src/desktop` default-exports `desktopPlugin(name, (context) => methods)`
  from `@kestack/desktop-platform`, with `{ os: ['macos'] }` when it runs on
  some operating systems only. It is Node and Electron, never in the
  page. Native code (a `.node` addon, a helper) loads inside `make`,
  never at the top of the module, so it never loads where it cannot run. `context` has the app's `shell`, a `dataDir` of its own, `emit`
  for the page's listeners, `onOpenUrl` for the app's scheme and `focus`.
- Native and desktop code keep their own state on disk: the page may not
  exist when the work finishes.

## The Service's contract

Every Service says what it can do where the page runs, as a tagged union
of its own ([ADR 0020](./adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)).
When no method works everywhere, the Service is the union itself
([ADR 0030](./adr/0030-a-plugin-service-is-its-support-union.md)):

```ts
const app = yield * AppUpdate;
if (app._tag === 'Available') yield * app.openStore;
else say(app.reason); // 'Browser' or 'AppLacksPlugin'
```

When some methods work everywhere, they stay on the Service, beside a
`support` union:

```ts
// Every method works everywhere; the union says how well.
type DownloadSupport =
  | {
      _tag: 'Background';
      via: 'BackgroundFetch' | 'URLSession' | 'DownloadManager' | 'DesktopApp';
    }
  | {
      _tag: 'WhileOpen';
      reason:
        | 'BrowserLacksBackgroundFetch'
        | 'AppQuitsOnClose'
        | 'AppLacksPlugin';
    };

// A method that works only somewhere lives on the variant where it does.
type AppUpdateService =
  | { _tag: 'Available'; info; check; openStore }
  | { _tag: 'Unavailable'; reason: 'Browser' | 'AppLacksPlugin' };
```

Haptics is the one that does nothing where it cannot work, as nobody waits
for a haptic: `play` is always there, beside a `support` that says why
([ADR 0032](./adr/0032-haptics-can-be-called-anywhere-and-its-layer-listens.md)).

When writing one:

- Name each variant for what the app can do (`Background`, `WhileOpen`,
  `NeedsPermission`), and give it what only it allows: its methods, and
  data such as `via`.
- A method that works on every platform stays on the Service; one that
  does not is on the variants where it works.
- Where the plugin cannot work at all, the variant is
  `{ _tag: 'Unavailable', reason }`, with a reason of the plugin's own. A
  different message for the person is a different reason.
- Two to four variants. More, or methods that split differently on each
  platform, means two plugins.
- A union of plain data is a Schema (`Schema.TaggedUnion`), so a page can
  keep it in its Model.
- Build the union in the Service from the plugin's plain JSON and the
  `platform()`, so every version answers the same contract. A version that
  goes back on what `support` said is a broken build: die, do not add a
  reason.

The background services also share these verbs:

| Member              | What it does                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| `start` / `enqueue` | Takes a durable description with a caller-chosen id; `Exists` if the id is taken. |
| `get`, `list`       | Read the records, from disk.                                                      |
| `cancel` / `remove` | Stop it, and forget it with anything it stored.                                   |
| `changes`           | A Stream of every change, from any tab, the worker, native or desktop code.       |

Errors are one tagged error per package with a `reason` for what went
wrong (`Exists`, `NotFound`, `Cancelled`, `Failed`), never for what the
platform lacks: that is `support`'s to say.

## Adding a plugin

1. Copy the shape above into `platform/plugins/<plugin>`, at version
   `1.0.0`.
2. Write `src/contract` first: the JSON every version agrees on.
3. Write the Service over `nativePlugin()`, and its tests against a fake plugin.
4. Write `src/service/browser` with fakes for the browser APIs (see the
   background packages' `tests/fakes.ts`), then its `background/` if it
   needs one.
5. Write the versions a shell does better: Swift and Java for iOS and
   Android, `src/desktop` for the desktop. A desktop-only plugin (a
   tray, a global shortcut) has a web version that says it is not
   supported, and a desktop one.
6. Check them in `apps/hybrid` against the dev server (`pnpm dev`):
   `pnpm dev:mobile`, then `pnpm build:ios`; `pnpm dev:desktop`. For the
   Android emulator and devices, deploy the web half first (a PR's
   preview) and point `pnpm sync:mobile` at it with `SHELL_URL`.
7. Add a page and self-test cases to `apps/hybrid`, and run the self-test
   in a browser, the Android app, the iOS app and the desktop app.

## A plugin's version

A plugin with native code keeps a real semver version, unlike the rest of
the repo, because installed apps carry it:

- `patch`: a fix that changes nothing a website relies on.
- `minor`: something new a website may use, such as a new method.
- `major`: a change that breaks what a website relies on.

The author bumps it in the changeset; nothing checks it. The website's
manifest names the version of each native plugin it uses, and each app is
built with its own (written into `capacitor.config.json` by
`kestack-mobile sync`, and into the desktop app by `kestack-desktop`). An
app fits a website when, for each plugin both name, the majors match and
the app's minor is at least the website's. An app refuses a website that
does not fit: `WebUpdate` says `NeedsNewerApp`, and the app offers the
store's newer app instead.

## An app's own plugins

A plugin only one app uses, often for one platform only, lives in that
app: a private package in its `plugins/` folder, added to its
`package.json` as `workspace:*`. Nothing goes in `app.config.ts`.
Hybrid has three, one per platform:

```
apps/hybrid/plugins/
├── desk-island/     desktop only: src/desktop.ts, named under kestack.plugin
├── live-activity/   iOS only: ios/ (Swift), Package.swift, and its widget
└── live-update/     Android only: android/ (Java)
```

- Each has the same `src/`: the plugin contract, and the Effect service
  whose support union says `Unavailable` everywhere else, with a reason
  the page says to the person ("Only in the iOS app").
- Its package.json names what Capacitor and the desktop shell build in:
  `capacitor.ios` and `capacitor.android` for `cap sync`, and
  `kestack.plugin.desktop` for the desktop shell, as a shared plugin's
  does. Its `exports` point at its source: it is never built or
  published.
- Some native parts need the app's project itself. An iOS widget, such
  as the one a Live Activity is drawn by, needs a target of its own in
  the Xcode project; `live-activity` adds it once with its
  `scripts/add-widget-target.rb`, and its code stays in the plugin.
- A plugin a second app needs moves to `platform/plugins/`, as it is.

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
