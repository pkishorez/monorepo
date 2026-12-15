# @kestack/plugin-local-pages

Web pages an app downloads, keeps on disk and serves itself, as an Effect service: each bundle on its own secure origin, the Hub at Capacitor's own origin, and a reason everywhere else.

## Big picture

A page the app frames from the web lives by the web view's rules: on iOS a
framed page loses its IndexedDB and localStorage at every launch, and an app
gets three service workers in all. So instead the app downloads each page as
a bundle of files, checks every file against the bundle's manifest, keeps
them on disk, and serves them itself. Nothing is fetched again until a new
version is installed, and the page works with no network at all.

This package is one Effect service, `LocalPages`. Its `support` is `Local`
in the iOS and Android apps, `via` a `WKURLSchemeHandler` or the
`WebViewClient`. Each installed page is served at an origin of its own
(`kestack-page://<name>.kestack-page.invalid/` on iOS,
`https://<name>.kestack-page.invalid/` on Android), so one page cannot read another's storage, and its OPFS survives
a relaunch. `useHub` serves one bundle as the app's own pages, at
`capacitor://kestack-page.invalid` or `https://kestack-page.invalid`, with the
native bridge.
Everywhere else `support` is `Unavailable`: `Browser`, `DesktopApp`,
`AppLacksPlugin`, or, in an iOS app set up without it, `AppLacksSchemeHandler`
or `AppBoundDomains`.

An iOS app makes its web view with `LocalPagesViewController`, one line in
its `CapacitorView.swift`; Android needs nothing. The app's hostname in
Capacitor's config must be `kestack-page.invalid`, which `kestack-mobile sync`
writes: on iOS any other one loses the pages' storage
([ADR 0036](../../../../docs/adr/0036-an-app-and-the-pages-it-serves-are-one-site.md)). What each platform does,
what it guarantees and where it stops is in
[docs/platforms.md](./docs/platforms.md). Connect's Hub uses this to keep
every Plugin page on the phone.

Every package in `platform/shell/plugins/` has the same shape:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md),
[ADR 0020](../../../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
and [docs/plugins.md](../../../../docs/plugins.md).
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-local-pages @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: registers the plugin, native in the apps and a stub in a
  browser.
- `@kestack/web-platform`: `plugin()` picks the version and `platform()`
  says where the page runs.
- `effect`: the service and its methods are Effect values.

## Exports

### `@kestack/plugin-local-pages`

| Export             | What it does                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `LocalPages`       | The service: `support` says whether the app can serve pages from disk, and gives the calls. |
| `LocalPages.layer` | Provides the service over the LocalPages plugin, native in the apps.                        |
| `LocalPagesError`  | What a call fails with, by `reason`: `Invalid`, `NotFound`, `Corrupt` or `Failed`.          |
| `Installed`        | The Schema of an install's answer: name, version, when, and whether it downloaded anything. |
| `LocalPage`        | The Schema of one installed page: its name, version, when it was installed, and its URL.    |

## Usage

### Install a page and frame it

The Hub installs a page's bundle before it frames it, and frames it at the
URL the app serves it from. A second install of the same version downloads
nothing, so the Hub can call it every time.

```ts
import { LocalPages } from '@kestack/plugin-local-pages';
import { Effect } from 'effect';

const frameUrl = (name: string, door: string, token: string) =>
  Effect.gen(function* () {
    const support = yield* (yield* LocalPages).support;
    if (support._tag !== 'Local') return `${door}/`; // support.reason says why
    yield* support.install({
      name,
      manifestUrl: `${door}/connect/bundle.json`,
      headers: { authorization: `Bearer ${token}` },
    });
    return yield* support.urlFor(name);
  });
```

- `install` fetches the manifest, then every file it names, six at a time,
  and checks each file's size and SHA-256 before the new version replaces
  the old one. Any failure leaves the installed version as it was.
- `urlFor` gives `kestack-page://<name>.kestack-page.invalid/` on iOS and
  `https://<name>.kestack-page.invalid/` on Android; `/` is the manifest's
  `entry`.

### Start the app in a downloaded Hub

The app's own built-in page is a small bootstrap: it installs the Hub's
bundle and serves it as the app's pages. From then on the app starts in
the Hub.

```ts
const start = Effect.gen(function* () {
  const support = yield* (yield* LocalPages).support;
  if (support._tag !== 'Local') return;
  const installed = yield* support.list;
  if (!installed.some((page) => page.name === 'hub'))
    yield* support.install({ name: 'hub', manifestUrl: HUB_MANIFEST });
  yield* support.useHub('hub');
});
```

- `useHub` needs the bundle's `entry` to be `index.html`: Capacitor serves
  it for `/` and every path without an extension.
- After an app update, the first launch starts from the built-in page
  again, as Capacitor does with its own server path; the bootstrap reads
  `list` first, so it serves the Hub it has without the network.
- `resetHub` goes back to the built-in page.

### The launch screen

`LocalPagesViewController` on iOS, and the plugin on Android, keep the
app's launch screen over the web view from the start, so the pages the app
passes through while it opens never flash. Call `shown` once the page has
drawn what the user came for, or has something to say, such as a sign-in or
an error: the launch screen fades away. It also fades by itself after 3
seconds. On Android it is the app's `@drawable/splash`.
