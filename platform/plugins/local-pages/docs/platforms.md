# Platforms

What `support` is on each platform, where pages are kept and served, and
what each cannot do.

## The bundle

`install` fetches a manifest from `manifestUrl`, with the `headers` given:

```json
{
  "name": "todos",
  "version": "<opaque string>",
  "entry": "index.html",
  "files": [{ "path": "index.html", "sha256": "<hex>", "size": 123 }]
}
```

- Each file is fetched from `new URL(path, manifestUrl)`, with the same
  headers. A `path` is relative, with no `.` or `..` part, no leading `/`
  and no backslash; a manifest that names one is `Invalid`.
- A file whose size or SHA-256 does not match is `Corrupt`; a request that
  does not answer 200 is `Failed`. Either way the version installed before
  stays current, and nothing of the new one is kept.
- The same `version` as the current one downloads nothing: `fresh` is
  false. The manifest's `name` is not checked: the app picks the name.
- A page's name is the first part of its host: `^[a-z0-9][a-z0-9-]{0,62}$`.

## On disk

`<Application Support | filesDir>/local-pages/<name>/` holds one folder per
version, named for the first 32 hex digits of the version's SHA-256 (so any
version string is safe as a folder), and `current.json`, which names the
current one. A new version is downloaded into a temporary folder, moved
into place, then made current by replacing `current.json` in one atomic
write. Older versions are deleted then, except the one the app serves as
its Hub, which goes at the next launch. Folders an interrupted install
left behind go at the next launch too.

## Serving

- Only the current version of the page the host names is served. `/` is
  the manifest's `entry`; any other path is that file, or a 404. There is
  no fallback to `index.html` for other paths.
- A path with a `.` or `..` part, or an encoded `/`, `\` or NUL, is a 404,
  as is anything outside the version's folder.
- The query string never changes which file is served.
- Every answer has `Content-Type` by extension and `Cache-Control: no-cache`.

## iOS

- **Version.** Ours, in Swift. `support` is `Local` via
  `WKURLSchemeHandler`. Pages are at
  `kestack-page://<name>.kestack-page.invalid/`.
- **Setup.** The web view's configuration is made before any plugin loads,
  so the scheme handler is added by the view controller that makes it. In
  `ios/App/App/CapacitorView.swift`, return `LocalPagesViewController()` (or
  subclass it) in place of `CAPBridgeViewController()`, and
  `import LocalPagesPlugin`. An app with its own `CAPBridgeViewController`
  subclass can instead call `LocalPages.register(on:)` in its
  `webViewConfiguration(for:)`. Without either, `support` is `Unavailable`,
  `AppLacksSchemeHandler`.
- **App-Bound Domains.** `limitsNavigationsToAppBoundDomains`, or
  `WKAppBoundDomains` in `Info.plist`, stops WebKit loading custom schemes
  at all: `support` is `Unavailable`, `AppBoundDomains`. Remove both.
- **Origins.** Each host is a secure origin of its own. The Hub at
  `capacitor://kestack-page.invalid` can frame them. A Hub served over `https` cannot
  frame a custom scheme.
- **Hostname.** Capacitor's `server.hostname` must be `kestack-page.invalid`,
  the parent of every page's host; `kestack-mobile sync` writes it. iOS
  deletes the storage of a site nobody has tapped, at most once an hour, and
  counts a tap in a frame for the app's own site only. With another hostname
  each page is a site of its own, and loses its storage after an hour.
- **Storage.** In a framed page, OPFS, with sync access handles in a
  Worker, and the Cache API survive a relaunch. localStorage and IndexedDB
  are wiped at every launch. There are no cookies and no service worker.
- **The native bridge.** WebKit gives Capacitor's `bridge` message handler
  to every frame. The plugin puts a guard in front of it when it loads, so
  only the app's main frame can call native plugins; a framed page that
  posts to it is ignored.
- **The Hub.** `useHub` points Capacitor's own server at the bundle's
  folder and reloads; the name is kept in `UserDefaults` and served from the
  start of the next launch. After an app update the first launch starts
  from the built-in `webDir`, as Capacitor itself does.

## Android

- **Version.** Ours, in Java. `support` is `Local` via `WebViewClient`.
  Pages are at `https://<name>.kestack-page.invalid/`: custom schemes are
  not origins Android's WebView can use. `.invalid` never resolves, so no
  request for it leaves the device.
- **Setup.** None but the hostname iOS needs. When the plugin loads it puts its client in place of
  Capacitor's own: it extends `BridgeWebViewClient`, answers the page hosts,
  and leaves every other request to Capacitor. Another plugin that also
  replaces the client would undo this.
- **Origins and storage.** Each host is a full secure origin, and every
  kind of storage persists in a framed page.
- **The native bridge.** Capacitor gives `androidBridge` to the app's own
  origin only, so framed pages cannot call native plugins.
- **The Hub.** `useHub` calls Capacitor's `setServerBasePath` and writes the
  folder where Capacitor reads its persisted server path, so the next launch
  starts in it. After an app update the first launch starts from the
  built-in `public` folder, as Capacitor itself does.

## Web and desktop

There is nothing to serve from: `support` is `Unavailable`, `Browser` or
`DesktopApp`, and every call of the web plugin refuses `Unsupported`.
