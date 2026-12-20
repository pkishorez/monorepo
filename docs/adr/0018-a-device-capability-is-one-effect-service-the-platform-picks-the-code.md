# A device capability is one Effect Service; the platform picks the code that runs it

Status: how the code is picked is replaced by
[ADR 0028](0028-an-app-starts-once-per-platform-and-a-plugin-gives-a-layer-for-each.md);
the rules for each package stand.

The same app runs as a PWA in a browser and inside a shell on Android, iOS
and the desktop. Work that must go on after the page closes (a large
download, a request sent when the network comes back) is done differently
on each: Background Fetch and Background Sync in a service worker,
`URLSession` on iOS, `DownloadManager` and WorkManager on Android, the
Electron main process on the desktop. ADR 0007 keeps the web as the only
platform the stack is built for; a shell is how that web app also ships as
a native app, so the native code sits under the same API rather than
beside it.

Each capability is one package in `capabilities/` with one Effect Service
(`BackgroundDownload`, `BackgroundSync`, `AuthSession`) over one plugin
contract (`src/plugin`): the methods and JSON shapes every version agrees
on. The service gets its plugin from `plugin(name, { web })` in
`@kestack/web-platform/plugins`, which picks the version for where the
page runs: Capacitor's native plugin on iOS and Android, the desktop
shell's main process on the desktop, and the web version everywhere else,
or wherever a shell has none. App code provides `X.layer` everywhere and
never checks the platform.

A capability's other halves are doors of its package, named in its
package.json under `kestack.capability`: `worker`, which the PWA's service
worker starts, and `desktop`, which the desktop shell's main process runs.
An app lists neither; depending on the package is enough, as it is for
`cap sync` and the native halves.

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
- **Honest support.** `support` says what this platform really does, such
  as whether the work goes on with the app closed. Where it cannot, the
  web falls back to doing the work while the page is open, and says so,
  rather than pretending.

## Considered options

- **Capacitor picks the code** (`registerPlugin` in each service), as this
  ADR first said: rejected once a desktop shell came. Capacitor knows only
  the web, iOS and Android, so the desktop would have needed a second
  mechanism beside it. Capacitor still runs the native code on iOS and
  Android, under `plugin()`.
- **A separate RPC contract for the desktop**, such as rpc-toolkit with
  Effect Schemas: rejected. The plugin contract already exists and every
  service's bridge already takes any object that implements it, so the
  desktop's main process implements the same one.

Capacitor iOS is a separate distribution from the Safari home-screen PWA,
which cannot reach native code; there the web implementation runs, with
its limits.

How a package is laid out, and how to add another, is in
[docs/plugins.md](../plugins.md).
