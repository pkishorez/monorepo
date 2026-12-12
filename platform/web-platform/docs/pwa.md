# The PWA

Why the PWA's code works the way it does, where the code cannot say it. The
decisions behind it are in [docs/adr/](./adr/) and in the monorepo's
[ADR 0013](../../../docs/adr/0013-the-service-worker-answers-every-page-with-the-app-shell.md)
and [ADR 0014](../../../docs/adr/0014-the-service-worker-keeps-the-static-data.md).

## The message to the worker

The one message a page sends a worker goes to the waiting worker, a newer build
than the page ([ADR 0003](./adr/0003-control-channel-separate-from-worker-rpc.md)).
So every worker ever shipped must understand it: a field is never changed or
removed, and a new `type` is added instead. Its key, `__pwaToolkit`, keeps the
name of `@kestack/pwa-toolkit`, which the PWA was.

A worker ignores a `type` it does not know and sends no reply. The page gives
up on a reply after 3 seconds.

## The Build ID

- The Build ID is a hash of the Precache list and the worker config, the same
  in Node and in the browser whatever the list's order. The build's commit and
  time do not feed it, so a rebuild of the same code is no update.
- HTML never goes in the Precache list: the documents carry the Build ID,
  which is computed from that list. Source maps and images other than the
  manifest icons stay out unless `include` names them.
- The client environment builds first, so it never knows the Build ID. The
  server environment gets it once the client build made it, and the page reads
  it, with the commit and time, from the meta tags the server rendered. So a
  page reports the build that rendered it, even while a newer one waits.
- Every cache's name starts with `web-platform:pwa:`. Installed apps may still
  hold caches named `pwa-toolkit:`, from when the PWA was
  `@kestack/pwa-toolkit`: a version deletes them as it activates, and clearing
  the Runtime Caches on sign-out reaches them too.

## Caching rules

- A rule's `match` holds when every condition it has holds. `origin` is
  `'same-origin'` (the default) or an exact origin, such as
  `'https://fonts.gstatic.com'`. `pattern` is a regex tested against the full
  URL. `destination` lists `Request.destination` values.
- Every preset keeps the Static Data
  ([ADR 0014](../../../docs/adr/0014-the-service-worker-keeps-the-static-data.md)).
  A file there is under its build's ID, so it never changes: the worker keeps
  each one it fetched and never asks again. A newer build's files are other
  URLs; an older build's fall out, the oldest first.
- The Static Data path and the App Shell's paths are written in the PWA, not
  imported from Kabuki Start, so the worker carries none of Start.
- A cross-origin response without CORS is opaque: its status is hidden, and it
  cannot be rebuilt with a time stamp. It is saved as it is, so `maxAgeSeconds`
  never ages it out.
- `network-first` falls back when the network fails or is slower than its
  timeout. With nothing to fall back to, it keeps waiting. A timed-out call
  keeps running, kept alive, so it still updates the cache.
- The worker decides who answers a request synchronously, so it can call
  `respondWith` in time: only GET over http(s); `neverCache` paths skip every
  cache, navigations included; then navigations, Precache entries and Runtime
  Cache rules.

## Saving the App Shell

- Each Precache entry is fetched past the HTTP cache, so a stale file is never
  saved.

- A browser refuses a redirected response as the answer to a navigation, and
  the App Shell answers navigations. So the worker saves a fresh copy without
  the redirect.
- A browser can answer even a `reload` fetch with a copy an older deploy drew;
  iOS Safari did. That copy points at hashed assets the deploys since have
  deleted, so kept, it would load unstyled for the whole life of the build. So
  a page another build drew is asked for once more, past every cache, and
  install fails if it is still another build's.
- A copy already in the cache is checked too: a deploy that changes no asset
  keeps the Build ID, and so the cache of the last install.
- A navigation to a path that ends in a file name, or to Kabuki Start's own
  `/_kabuki/` addresses, is never a page of the app, so the worker leaves it
  to the network.

## Versions

- The first install skips waiting, so the first visit is controlled at once.
  A later version waits for the Update Prompt's command.
- While a newer build is downloading or waiting, the active worker keeps every
  Precache: one of them is that build's, and it cannot tell which. The newer
  build deletes the rest when it activates.
- The worker registers with `updateViaCache: 'none'`, so every update check
  asks the network. `_headers` sends `Cache-Control: no-cache` for `sw.js` and
  the manifest, so browsers revalidate them; a path the app already lists is
  left to it.
- With the PWA off (the Kill Switch, or dev without `dev: true`), the page
  removes any worker an earlier build or dev session left, with its caches.
- The Kill Switch is a plain script with none of the worker's runtime, so it
  works even when the runtime is what broke.

## Status

The Status is read from the browser's own service worker events
([ADR 0007](./adr/0007-one-status-core-and-standalone-extras.md)):

- A waiting worker is an update only when a previous version controls the
  page. On a first visit, the first worker takes control of a page that had
  none: the Status becomes Ready, and the page does not reload.
- When the first install fails, for example on a Precache download, the
  worker turns redundant with none active. The Status is Unsupported, and the
  next page load tries again.
- `prompts: { update: 'reload' }` takes each build once per tab session. A
  page that comes back still on the build it updated from keeps running, so an
  update that does not take never reloads the page again and again.

## Install

- `beforeinstallprompt` is Chromium's alone, and not in the DOM types. The
  browser fires it once, early, so `Pwa` listens from the root. Each event can
  prompt once.
- A dismissal is remembered in `localStorage` for 30 days. Some private modes
  throw on `localStorage`; there a dismissal lasts for the page only.
- On a wide screen the Install Prompt is not modal: an invitation nobody asked
  for must not take focus from the page. On a narrow one it is a Drawer, and it
  is dismissed once it has slid away.
- The display mode queries are tried most specific first: an app in
  `window-controls-overlay` matches no other mode.
- iOS Safari before 16.4 has no display mode query for a home-screen app, so
  `navigator.standalone` is read too.
- The Install Prompt puts its primary action last, at a thumb's size on touch.

## iOS

- The Apple touch icon is the manifest's 180×180 icon, else its first PNG that
  is not maskable: iOS ignores maskable icons.
- iOS picks a startup image by the screen's portrait size in points, its scale
  and the way it is held; the image is in pixels, as held. iPhones open web
  apps in portrait only, and an iPad opens either way, so each iPad gets two
  images.
- iOS shows a startup image only with `apple-mobile-web-app-capable`, so that
  tag comes only with `splash: true`. It puts the app in a legacy mode where the
  status bar ignores a change of `theme-color` in place, so the Status Bar
  Surface tints it instead.

## The build

- The build version's commit is `git rev-parse --short HEAD`, with `-dirty`
  when tracked files have changes. Any failure, such as no git, no checkout or
  a call that hangs, means no commit.
- In a plain Vite app, with no builder of its own, Vite builds every
  environment only after the plugins' post hooks. The PWA needs the client
  built before it writes the worker, so it builds them then, as Vite would.
- On the server, `@kestack/web-platform` stays in Vite's module graph, not
  externalized, so its import of `virtual:web-platform/pwa/client` resolves. In
  the browser it is pre-bundled, the virtual module left out for the plugin to
  serve.
- The worker is built with the client environment's export conditions, so it
  reads each package as the page does: from `src` under `vite dev`, from
  `dist` in a build.
- Under `vite dev` the worker runs only with `dev: true`: Build ID `dev` and an
  empty Precache, so everything goes to the network.

## Worker plugins

A plugin that throws while it starts is logged, and the PWA and the other
plugins keep working
([ADR 0008](./adr/0008-service-worker-plugins-are-module-specifiers.md)).

## The New build fake

`pwa/fake` answers std-toolkit's `OnOutdated` with no service worker:

1. Asked once per page load; asked again, it does nothing more.
2. It waits for a newer build to be out, as the PWA waits for one to download.
3. Then the page is the newest build, so nothing newer is out. A notice says
   so, and after `RELOAD_AFTER` the page reloads.

It logs `kestack-fake`, the mark every fake carries, so a production build
that brings it in fails.
