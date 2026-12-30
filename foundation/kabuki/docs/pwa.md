# The PWA

`@kestack/kabuki/pwa` is the headless PWA Start builds with
`start({ pwa })`: the manifest and icons, the Service Worker, and in the
page its status, updates, head tags, install, online state and kept pages.
The Web Platform draws its prompts. This file says why the code works the
way it does, where the code cannot say it. The decisions are in the
monorepo's
[ADR 0013](../../../docs/adr/0013-the-service-worker-answers-every-page-with-the-app-shell.md)
and [ADR 0014](../../../docs/adr/0014-the-service-worker-keeps-the-static-data.md),
the Web Platform's [docs/adr/](../../../platform/web-platform/docs/adr/),
where the PWA was built, and
[ADR 0058](adr/0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md).

## Exports

| Export                       | What it is                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `@kestack/kabuki/pwa`        | updates, display mode, install, online, storage, the head tags, splash, `Pwa`: nothing drawn |
| `@kestack/kabuki/react/pwa`  | `PwaProvider`, `usePwa`, `PwaHead` and a hook for each of the others, for an app React draws |
| `@kestack/kabuki/pwa/worker` | `runServiceWorker`, for a Service Worker entry of your own, and its plugins                  |
| `@kestack/kabuki/pwa/vite`   | the Vite half, used by `start()`                                                             |
| `@kestack/kabuki/pwa/fake`   | a new build, faked, with no Service Worker                                                   |
| `@kestack/kabuki/pwa/types`  | every option and result type                                                                 |

## What the worker keeps

- Precached: `/_shell.html`, every hashed file under `assets/`, the
  manifest and its icons. Never any other `.html`, `_data/**`, `_kabuki/**`,
  `sitemap.xml` or `robots.txt`. Source maps and images other than the
  manifest icons stay out unless `include` names them.
- A navigation, not under `neverCache`, is answered with the precached App
  Shell, offline too. A navigation to a path that ends in a file name, or
  under `/_kabuki/` or `/_data/`, is never a page of the app, so it goes to
  the network.
- Static Data, `/_data/*.json`, is read stale-while-revalidate in every
  preset: a page draws from what it kept, and the next visit has the new
  file. When a build activates, the worker deletes the Static Data every
  Runtime Cache holds, so the first visit after an update never draws the
  last build's data with the new code.
- Kept pages: `Pwa.cachePages(paths)` asks the worker to keep pages, their
  HTML and Static Data, for offline, from the Pages manifest
  (`/_kabuki/pages.json`); `Pwa.dropPages`, `Pwa.cachedPages` and
  `Pwa.pages` read and change them. They live in the cache `kabuki-pages`,
  which a new build leaves in place.
- A kept copy is the answer of last resort: Static Data goes through its
  rule first, and `kabuki-pages` answers only when that fails, offline.
  Static Data is shared by many pages, a layout's by every page under it,
  so a kept copy read first would hold it at the build that kept it. Each
  fresh copy fetched replaces the kept one.
- When a build activates, the worker reads its Pages manifest and checks
  the kept pages against it: one it no longer lists is dropped, one whose
  hash changed is kept again, and a file no kept page needs is deleted.
  Offline, it changes nothing.

## The messages to and from the worker

A page sends a command to any of its workers, the waiting one a newer build
than the page. So every worker ever shipped must understand it: a field is
never changed or removed, and a new `type` is added instead.

- `SKIP_WAITING`: the waiting worker takes over.
- `kabuki:version`: a worker answers its Build ID, when it was built
  (`builtAt`), when its last file was saved (`downloadedAt`, once it has
  been), and each file it holds, with its size. `versionOf('active' | 'waiting' | 'installing')` asks.
- `kabuki:progress`, from the worker: while it installs, a worker tells
  every open page, the ones an older worker serves included, how many of
  its files it has saved, after each one. A page opened mid-download hears
  the next one. Its
  key, `__pwaToolkit`, keeps the name of `@kestack/pwa-toolkit`, which the PWA
  was. A worker ignores a `type` it does not know and sends no reply. The page
  gives up on a reply after 3 seconds.

## The Build ID

- The Build ID is a hash of the Precache list and the worker config, the
  same in Node and in the browser whatever the list's order. The build's
  commit and time do not feed it, so a rebuild of the same code is no
  update.
- The App Shell is not in it: the Shell carries the Build ID, so it is
  drawn after the ID and listed after it. A change to the Shell alone keeps
  the Build ID and still changes the worker, so it is still an update. Each
  Precache entry is saved with its revision, and install downloads any
  entry whose saved revision differs, so the new worker saves the new Shell
  even into a Precache of the same name.
- The page reads it, with the commit and time, from the meta tags its
  Document carries, so a page reports the build that drew it, even while a
  newer one waits.
- Every cache's name starts with `web-platform:pwa:`, as it did before the
  PWA moved here, so an installed app keeps its caches. Caches named
  `pwa-toolkit:` are deleted as a version activates, and clearing the
  Runtime Caches on sign-out reaches them too.

## Caching rules

- A rule's `match` holds when every condition it has holds. `origin` is
  `'same-origin'` (the default) or an exact origin. `pattern` is a regex
  tested against the full URL. `destination` lists `Request.destination`
  values.
- Nothing meant for one visitor is saved, in a Runtime Cache or in
  `kabuki-pages`: only a GET with no `Authorization` header, answered 200
  without a redirect, with no `private` or `no-store` in `Cache-Control`
  and no `Cookie`, `Authorization` or `*` in `Vary`.
- A cross-origin response without CORS is opaque: its status is hidden, and
  it cannot be rebuilt with a time stamp. It is saved as it is, so
  `maxAgeSeconds` never ages it out.
- `network-first` falls back when the network fails or is slower than its
  timeout. With nothing to fall back to, it keeps waiting. A timed-out call
  keeps running, kept alive, so it still updates the cache.
- The worker decides who answers a request synchronously, so it can call
  `respondWith` in time: only GET over http(s); `neverCache` paths skip
  every cache, navigations included; then navigations, Precache entries and
  Runtime Cache rules.

## Saving the App Shell

- Each Precache entry is fetched past the HTTP cache, so a stale file is
  never saved.
- A browser refuses a redirected response as the answer to a navigation, and
  the App Shell answers navigations. So the worker saves a fresh copy
  without the redirect.
- A browser can answer even a `reload` fetch with a copy an older deploy
  drew; iOS Safari did. That copy points at hashed assets the deploys since
  have deleted, so kept, it would load unstyled for the whole life of the
  build. So the worker checks the Shell it got: it is this build's when its
  bytes match the revision the build listed, or, for a host that rewrites
  HTML, when it carries this build's Build ID. Another build's Shell is
  asked for once more with `cache: 'no-store'`, and install fails if it is
  still another build's.

## Versions

- A site in the middle of a deploy may answer a file it does not have yet with
  its own page, and a `200`. A script saved that way leaves the app blank at
  every open. So install fails when a file that is not `.html` comes as
  `text/html`, and the version before stays until the next check. One an older
  worker saved is downloaded again.
- An entry's revision can't be checked against its bytes: Vite writes a script's
  list of preloads after the revision is taken.
- The first install skips waiting, so the first visit is controlled at
  once. A later version waits for the update command.
- While a newer build is downloading or waiting, the active worker keeps
  every Precache: one of them is that build's, and it cannot tell which. The
  newer build deletes the rest when it activates.
- The worker registers with `updateViaCache: 'none'`, so every update check
  asks the network. `_headers` sends `Cache-Control: no-cache` for `sw.js`
  and the manifest.
- A page never calls `registration.update()` while it loads: the browser
  checks on every page load by itself. In Safari, leaving a page before that
  call is answered can stop every later check, so a fix never arrives, even
  after a reload. The page checks on focus, when it is shown again, and every
  `checkIntervalMinutes`.
- With the PWA off (the Kill Switch, or dev without `dev: true`), the page
  removes any worker an earlier build or dev session left, with its caches.
- The Kill Switch is a plain script with none of the worker's runtime, so it
  works even when the runtime is what broke.

## Starting every device afresh

When a broken version is on devices and a fix can't reach them, raise
`reset`, a number that is 0 when not given, and deploy the fix:
`pwa({ name, reset: 1 })`. Each device clears everything the site keeps on it
but its cookies, once, the next time the app is opened. Why it works so is in
[ADR 0064](adr/0064-a-reset-number-starts-every-device-afresh.md).

- Leave the number raised, and raise it again the next time.
- Whatever is only on the device is lost, unsent text included.
- It lives in `worker/reset/`. The worker asks it at install, at activation and
  before it answers a page.

## Status

The Status is read from the browser's own service worker events:

- The page never waits for the browser to register the worker. While `sw.js`
  can't be downloaded, Chrome and Safari may never answer `register()`. So the
  Status starts from the registration the browser already has, or as Installing
  on a first visit, and registering goes on behind it.
- A waiting worker is an update only when a previous version controls the
  page. On a first visit, the first worker takes control of a page that had
  none: the Status becomes Ready, and the page does not reload.
- When the first install fails, for example on a Precache download, the
  worker turns redundant with none active. The Status is Unsupported, and
  the next page load tries again.
- While a newer build installs, each `kabuki:progress` makes the Status
  UpdateDownloading, `done` of `total`. On a first visit it stays
  Installing.
- When a newer build's install fails, the Status is UpdateFailed. The next
  check installs it again, and skips every file already saved at its
  revision, so the download picks up where it stopped.
- `pwaClient` is the page's one client, the one `PwaProvider` starts, as an
  Effect: a service built on the PWA uses it, so the page registers once and
  hears every event once.

## Install and display mode

- `beforeinstallprompt` is Chromium's alone, and not in the DOM types. The
  browser fires it once, early, so the provider listens from the root. Each
  event can prompt once.
- A dismissal is remembered in `localStorage` for 30 days. Some private
  modes throw on `localStorage`; there a dismissal lasts for the page only.
- The display mode queries are tried most specific first: an app in
  `window-controls-overlay` matches no other mode. iOS Safari before 16.4
  has no display mode query for a home-screen app, so `navigator.standalone`
  is read too.

## iOS

- The Apple touch icon is the manifest's 180×180 icon, else its first PNG
  that is not maskable: iOS ignores maskable icons.
- iOS picks a startup image by the screen's portrait size in points, its
  scale and the way it is held; the image is in pixels, as held. iPhones
  open web apps in portrait only, and an iPad opens either way, so each iPad
  gets two images.
- iOS shows a startup image only with `apple-mobile-web-app-capable`, so
  that tag comes only with `splash: true`. It puts the app in a legacy mode
  where the status bar ignores a change of `theme-color` in place.

## The build

- The build version's commit is `git rev-parse --short HEAD`, with `-dirty`
  when tracked files have changes. Any failure, such as no git, no checkout
  or a call that hangs, means no commit.
- The worker, its scope, the manifest, its `start_url` and `scope`, and the
  Pages manifest the page reads all sit under Vite's `base`, as the files
  are written there: under `base: '/app/'` the worker is `/app/sw.js` and
  controls `/app/`. A relative or full-URL `base` names no path on this
  origin, so they stay at `/`.
- Start builds the worker last, after the pages and the App Shell are
  written, so the Precache list holds the Shell.
- The worker is built with the client environment's export conditions, so
  it reads each package as the page does: from `src` under `vite dev`, from
  `dist` in a build.
- Under `vite dev` the worker runs only with `dev: true`: Build ID `dev` and
  an empty Precache, so everything goes to the network.

## Worker plugins

`workerPlugins` names modules the worker imports and starts after its own
listeners, in order, on the same global. One that throws while it starts is
logged, and the PWA and the other plugins keep working.
