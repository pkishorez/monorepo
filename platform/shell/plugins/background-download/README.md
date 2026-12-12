# @kestack/plugin-background-download

Large downloads that finish while the app sleeps: one Effect service over Background Fetch in a PWA, URLSession on iOS, DownloadManager on Android and the main process on desktop.

## Big picture

An app that downloads a film, a map or a course has to survive the phone
locking, the tab closing and the app being swapped out. Each platform has
its own way to do that, and none of them looks like the others. This
package gives app code one `BackgroundDownload` Effect service for all of
them. The platform picks the implementation: the native one inside the
Android or iOS app, the Electron main process in the desktop app, the web
one in a browser or PWA. App code never checks the platform.

On the web, Chromium's Background Fetch carries the download after the tab
closes, and the package's service-worker plugin stores the file in Cache
Storage. Browsers without it (Safari, Firefox) download in the foreground,
and `support` says so: `Background` and `via` what, or `WhileOpen` and
why not. On iOS a background `URLSession` runs the
download while the app is suspended or terminated; on Android the system
`DownloadManager` does; in the desktop app the shell's main process
downloads with the app's own cookies, and goes on while the window is
closed for as long as the app runs. Every platform keeps the download records on disk,
so a reload or relaunch picks up where it stopped, and nothing stays
`running` forever.

What each platform guarantees, where it stops, and how to set it up are in
[docs/platforms.md](./docs/platforms.md). The PWA of an app that depends
on this package starts its worker half, and the desktop shell runs its
desktop half, with nothing to list. The sibling
[`@kestack/plugin-background-sync`](../background-sync) sends requests
the same way.

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout and how to add one.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-background-download @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: runs the native version on iOS and Android, and the
  web version's plugin class.
- `@kestack/web-platform`: `plugin()` picks the version for where the page
  runs.
- `@kestack/desktop-shell` and `electron` (optional): for the desktop half.
- `effect`: the service, its errors and its stream of changes are Effect
  values.

## Exports

### `@kestack/plugin-background-download`

| Export                        | What it does                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `BackgroundDownload`          | The service: start, read, pause, resume, cancel and remove downloads, get a URL for a finished file, and follow every change. |
| `BackgroundDownload.layer`    | Provides the service over the Capacitor plugin, native in the apps and web in a browser.                                      |
| `DownloadError`               | The error a refused call fails with; `reason` is `Exists`, `NotFound` or `Failed`.                                            |
| `DownloadSupport`             | The Schema of `support`: `Background` with `via`, or `WhileOpen` with a `reason`.                                             |
| `mirrorDownloadsToLiveStatus` | Mirrors active, paused, finished and failed downloads into `@kestack/plugin-live-status`.                                     |
| `downloadLiveStatusId`        | Builds the `LiveStatus` entry id for a download id.                                                                           |
| `toLiveStatusInput`           | Turns a `Download` record into a `LiveStatusInput` payload.                                                                   |

### `@kestack/plugin-background-download/worker`

| Export    | What it does                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| `default` | The service-worker plugin that finishes Background Fetch downloads, stores their files and tells open pages what changed. |

### `@kestack/plugin-background-download/desktop`

| Export    | What it does                                                       |
| --------- | ------------------------------------------------------------------ |
| `default` | The desktop version, run by the desktop shell in its main process. |

## Usage

### Download a file and play it when it is done

A page starts a download, follows its progress, and plays the file once it
is `done`. The same code runs in the PWA and in both apps.

```ts
import { Effect, Stream } from 'effect';
import { BackgroundDownload } from '@kestack/plugin-background-download';

const play = (video: HTMLVideoElement) =>
  Effect.gen(function* () {
    const downloads = yield* BackgroundDownload;
    const support = yield* downloads.support;
    if (support._tag === 'WhileOpen')
      console.info('Keep the app open until it finishes.', support.reason);

    yield* downloads.start({
      id: 'film-42',
      url: 'https://cdn.example.com/films/42.mp4',
      title: 'Film 42',
    });

    yield* downloads.changes.pipe(
      Stream.filter((download) => download.id === 'film-42'),
      Stream.tap((download) =>
        Effect.sync(() =>
          console.info(download.state, download.received, download.total),
        ),
      ),
      Stream.takeUntil((download) =>
        ['done', 'failed', 'cancelled'].includes(download.state),
      ),
      Stream.runDrain,
    );

    video.src = yield* downloads.src('film-42');
  });

Effect.runPromise(
  play(document.querySelector('video')!).pipe(
    Effect.provide(BackgroundDownload.layer),
  ),
);
```

- `start` fails with `Exists` when the id is known; `remove` it first to
  download again.
- `changes` adds one plugin listener per run and removes it when the stream
  ends, so taking until the end leaves nothing behind.
- `list` gives the newest download first, on every platform.
- `total` is `null` while the server has not said how big the file is.
- `src` gives a `blob:` URL on the web and the Capacitor file URL in the
  apps. An iOS app that loads a live site (`server.url`) cannot load that
  URL, so there the service reads the file into memory and gives a `blob:`
  URL; see [docs/platforms.md](./docs/platforms.md#apps-that-load-a-live-site).

### Set up each platform

The PWA names the worker plugin in its service worker,
`pwa({ plugins: ['@kestack/plugin-background-download/worker'] })`. iOS
forwards its background-session events from the app delegate. Android needs
nothing.

```swift
// AppDelegate.swift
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

- Without the worker plugin the web falls back to foreground downloads: the
  page asks the worker before it uses Background Fetch.
- iOS wakes the app when a download ends; `handleEvents` returns `false` for
  any other session, so other plugins can be asked in turn.
- Android declares its completion receiver in the plugin's manifest, which
  `cap sync` merges.
