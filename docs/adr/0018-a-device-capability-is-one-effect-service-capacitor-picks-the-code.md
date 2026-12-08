# A device capability is one Effect Service; Capacitor picks the code that runs it

The same app runs as a PWA in a browser and as a Capacitor app on Android
and iOS. Work that must go on after the page closes (a large download, a
request sent when the network comes back) is done differently on each:
Background Fetch and Background Sync in a service worker, `URLSession` on
iOS, `DownloadManager` and WorkManager on Android. ADR 0007 keeps the web
as the only platform the stack is built for; Capacitor is how that web app
also ships as a native app, so the native code sits under the same API
rather than beside it.

Each capability is one package in `capacitor/` with one Effect Service
(`BackgroundDownload`, `BackgroundSync`). The Service wraps a Capacitor
plugin made with `registerPlugin`, and Capacitor, not the app, chooses the
implementation: the native one inside the Android or iOS app, the web one
in a browser. App code provides `X.layer` everywhere and never checks the
platform. The service worker is part of the web implementation only; a
package that needs it ships a `./worker` export that
`@kestack/web-platform`'s `pwa({ plugins })` imports (ADR 0008 in
web-platform).

The rules every such package keeps:

- **Durable descriptions, not closures.** A job is data (a URL, headers, a
  body, an id) because it may run in another process, after a reload, a
  deploy or a reboot, with no page alive. Arbitrary Effect handlers are
  not accepted.
- **Caller-chosen ids, at-least-once.** Starting an id twice fails with
  `Exists`; a sync request carries the id as `Idempotency-Key`, so the
  server can drop a second delivery.
- **State on disk on every platform.** A reload, a kill or a relaunch
  picks up where it stopped; nothing stays `running` forever.
- **Honest support.** `support.background` says whether the work goes on
  with the app closed. Where it cannot, the web falls back to doing the
  work while the page is open, and says so, rather than pretending.

Capacitor iOS is a separate distribution from the Safari home-screen PWA,
which cannot reach native code; there the web implementation runs, with
its limits.

How a package is laid out, and how to add another, is in
[docs/capacitor-plugins.md](../capacitor-plugins.md).
