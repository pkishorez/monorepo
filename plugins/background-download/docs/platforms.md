# Platforms

One API, three implementations. This page says how each one works, what it
promises, where it stops, and what an app must add.

## The same on every platform

- `start` records the download before it begins and fails with `Exists` for
  a known id, finished or not. `remove` it first to download again.
- `cancel` stops an unfinished download (`cancelled`). A finished one is left
  as it is; an unknown id fails with `NotFound`.
- `remove` forgets the download and deletes its file. It never fails, and
  sends no change.
- `src` fails with `NotFound` until the download is `done`, and when its file
  is gone. It gives a URL the page can load: the platform's own when it has
  one, otherwise a `blob:` URL of the file (see below).
- `total` is `null` until the server says how big the file is (no
  `Content-Length`, or a compressed body). Once `done`, `total` equals
  `received`.
- Redirects are followed. An HTTP error status ends the download `failed`
  with `error` set to `HTTP <status>`.
- `cancel` or `remove` can land while the last bytes are being stored. The file
  stored after that is deleted, so no file is left without a download.
- Records live on disk. After a reload or relaunch the plugin compares them
  with what the system still runs: live downloads continue, and one the
  system no longer knows is marked `failed` with a reason. None stays
  `running` forever.

## Apps that load a live site

An app whose Capacitor config sets `server.url` (say
`https://hybrid.kishore.app`) runs its page on that https origin instead of
the bundled one. Where the file has no URL that origin can load, the
plugin's `src` answers `url: null`, and the service reads the file through
the plugin's `read`, 2 MB at a time as base64, into one `Blob` and returns
`URL.createObjectURL(blob)`, typed from the file's extension or
`application/octet-stream`. App code calls `src` the same way either way.

- Today only iOS does this; Android and the web always have a URL.
- Reading stops at the end of the file, and at an empty answer too, so a wrong
  `eof` cannot keep it going forever.
- The whole file lands in the page's memory, and crosses the bridge a third
  bigger as base64. That suits files of tens of megabytes. A film should
  play from a platform with a URL, or from a bundled iOS app.
- As on the web, the `blob:` URL lasts until the page unloads, the next
  `src` of the same id, or `remove`, which revoke it.

## Web (browser and PWA)

**With Background Fetch** (Chrome, Edge and other Chromium browsers, with
the worker plugin installed): `start` hands the request to
`registration.backgroundFetch.fetch`. The browser downloads it even after
every tab closes, and shows its own progress UI. The worker plugin handles
`backgroundfetchsuccess`, `fail`, `abort` and `click`, stores the body in
Cache Storage (`kestack-downloads`) and the record in IndexedDB
(`kestack-background-download`), and announces each change on the
BroadcastChannel `kestack-background-download`. Open pages record progress
from the registration's `progress` events and, because Chrome does not
always fire them, from the browser's own record once a second.
`support` is `Background` via `BackgroundFetch`.

**When the browser refuses or ignores it**: Chrome on Android can refuse a
Background Fetch (it ties it to the site's automatic-downloads permission),
and can leave `fetch()` unanswered. A refusal, or no answer within 10
seconds, makes the page download the file itself, as below; a registration
that turns up later is aborted, so nothing is fetched twice.

**Without it** (Safari, Firefox, iOS home-screen PWAs, or a service worker
without the plugin): the page fetches the file itself and streams it into
the same cache, recording progress as it goes. `support` is `WhileOpen`,
`BrowserLacksBackgroundFetch`. A dropped connection is tried twice more before the download
fails. A page holds a Web Lock per download while it runs it; the next
page load marks a download whose lock nobody holds `failed` ("The page
closed before the download finished").

**After a reload**, the page compares its records with what the browser still
runs, and every call waits for that first. A download the browser still runs is
followed again, and one it no longer knows is `failed`. One that has a result
is left alone: the worker is storing it at that moment.

Limits:

- Foreground downloads stop when the page closes, reloads or is frozen. On
  iOS Safari, a PWA download runs only while it is on screen.
- Before it uses Background Fetch the page asks the active service worker
  whether the plugin runs there, and waits up to 3 seconds for the answer:
  without the plugin, nothing would store the file.
  On the first visit, before a service worker is active, downloads run in
  the foreground. The answer is kept for as long as the page is open, except
  while there is no active service worker yet: then it asks again.
- Background Fetch reports no total unless the server sends
  `Content-Length`; `total` stays `null` until the download ends.
- Chrome schedules a Background Fetch through its download service. With
  every tab closed, or on Android with Chrome in the background, it may
  pause a download and resume it minutes later. It finishes; it is not
  instant.
- A cross-origin URL needs CORS on its server.
- Cache Storage can be evicted by the browser under storage pressure; `src`
  then fails with `NotFound`. Ask for `navigator.storage.persist()` to make
  that unlikely.
- `src` builds a `blob:` URL from the cached file. It lasts until the page
  unloads or the download is removed.
- Several tabs share the records and hear each other's changes; `remove`
  in one tab stops a download another tab runs.

How the cache and the records are kept:

- A cache finds a file by its URL. Each download gets a made-up URL from its
  id, so two downloads of one address stay apart.
- The browser hands over a body already unpacked. So only the headers that
  describe it are kept, its type and file name, and not its length or
  compression.
- A change to a record reads and writes it in one transaction, so the page and
  the worker never overwrite each other. It never brings back a record that was
  removed.
- A BroadcastChannel does not hear its own messages, so each tab tells itself
  about its own changes.

Setup: name the worker plugin in the PWA's service worker.

```ts
pwa({ plugins: ['@kestack/plugin-background-download/worker'] });
```

An app with its own `src/sw.ts` passes it to `runServiceWorker({ plugins })`.

## Desktop

The desktop shell's main process runs `src/desktop`. It downloads with
`net.fetch` in the default session, Chromium's network stack with the
app's own cookies, into the plugin's folder in the app's data
(`plugins/BackgroundDownload/files`), and keeps the records beside
it in `downloads.json`.

- **Background.** It goes on while the window is closed, as long as the
  app runs. On macOS closing the window leaves the app running, so
  `support` is `Background` via `DesktopApp` there; on Windows and Linux
  closing the last window quits, and it is `WhileOpen`, `AppQuitsOnClose`.
- **Relaunch.** A download a quit cut off carries on at the next launch,
  with `Range` from the bytes on disk when the server answers 206, else
  from the start.
- **The file.** The page has no URL it may load the file from, so `src`
  answers none and the service reads it through `read` into a blob URL, as
  on iOS. Fine for tens of megabytes, not for films.
- **Cancel.** A cancelled download's partial file is deleted.
- **The records.** A change is written at once, and progress at most once a
  second, so a crash loses at most a second of it. The size of the file on disk
  says how far the download really got, so that is where it carries on. When
  `downloads.json` cannot be read, the list starts empty rather than the plugin
  not starting at all.

## iOS

A background `URLSession` (identifier `kestack.background-download`) runs
every download. The system carries on while the app is suspended or
terminated by the system, and relaunches the app in the background when a
download ends. Records are JSON in Application Support
(`kestack-background-download.json`); files move to
`Application Support/Downloads/<id>/<file name>`, excluded from iCloud
backup. On launch the plugin reattaches to the session's tasks with
`getAllTasks`. `support` is `Background` via `URLSession`. In a bundled app `src` is the
bridge's `portablePath` for the file (`capacitor://localhost/_capacitor_file_/…`),
which `<video>`, `<img>` and `fetch` can load. With `server.url` set the
page is on an https origin that cannot load the `capacitor:` scheme, so
the plugin answers `url: null` and the service reads the file instead (see
[Apps that load a live site](#apps-that-load-a-live-site)).

With `whenDone`, iOS shows a notification when the download ends while the app
is not on screen, even with the app closed, if the person allowed
notifications. Its `data` comes back through the `tapped` stream of
[`@kestack/plugin-notifications`](../../notifications). Android's own download
notification says it there, and the other platforms ignore `whenDone`.

Limits:

- A user force-quit cancels every transfer. On the next launch the plugin
  resumes a download from where it stopped when the server allows it
  (`ETag` and `Range`), up to three times; otherwise it is `failed` with
  "The app was force-quit".
- A download whose task is gone after a relaunch (device restart, reinstall)
  is marked `failed` ten seconds after launch, once the system has delivered
  any events it held.
- The system decides when background transfers run; on low power or poor
  networks they can wait.
- `paused` appears only for a task the system suspended.

Setup: forward the app delegate's background-session events.

```swift
import BackgroundDownloadPlugin

func application(
  _ application: UIApplication,
  handleEventsForBackgroundURLSession identifier: String,
  completionHandler: @escaping () -> Void
) {
  if BackgroundDownloadPlugin.handleEvents(identifier: identifier, completionHandler: completionHandler) {
    return
  }
  completionHandler()
}
```

`cap sync` rewrites this package's `Package.swift` to point at the app's
installed `@capacitor/ios`, as it does for every plugin.

## Android

The system `DownloadManager` runs every download, into the app's external
files directory (`downloads/<SHA-256 of id>/<file name>`), with its own
notification.
It goes on while the app is closed and retries on network loss. Records are
JSON in SharedPreferences. While JavaScript listens to `changes`, the plugin
polls DownloadManager every half second for progress; a manifest receiver
for `DOWNLOAD_COMPLETE` records the end even while the app is closed.
`support` is `Background` via `DownloadManager`. `src` is the Capacitor file URL for the
file on the page's own origin (`getLocalUrl()`): `https://localhost` in a
bundled app, the `server.url` origin in an app that loads a live site.
Capacitor's local server answers `/_capacitor_file_/` paths on that origin
too, for sub-resource requests (`<video>`, `<img>`, `fetch`) only, so the
URL is same-origin with the page and nothing is read into memory.

Limits:

- `paused` means DownloadManager is waiting: for a network, for Wi-Fi, or
  to retry.
- DownloadManager resumes a dropped download with a `Range` request, so the
  server must send `Content-Length` and answer ranges; a streamed body
  without a length restarts or stalls.
- A user who clears downloads in the system's Downloads app, or the app's
  data, ends them; the plugin then marks them `failed`.
- Only `http` and `https` URLs, and cleartext `http` only where the app's
  network security config allows it.

Setup: nothing. `cap sync` adds the plugin and merges its manifest.
