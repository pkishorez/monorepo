# One manifest, and one Updates service on every platform

Status: accepted, refined by
[ADR 0031](0031-a-native-app-updates-its-own-copy-of-the-website.md) for
native apps. Narrows how
[ADR 0027](0027-a-native-app-carries-its-own-bundle.md) installs an update;
the rest of it stands. Builds on
[ADR 0028](0028-an-app-starts-once-per-platform-and-a-plugin-gives-a-layer-for-each.md).

An app updates the same way on the web, on mobile and on the desktop. It
asks one service, `Updates`, what is going on, and decides when to switch.

## The service

```ts
class Updates extends Context.Service<Updates, {
  readonly current: Effect<Version>;               // the version running now: its files and their sizes
  readonly check: Effect<Checked, UpdateError>;    // checks now; a newer version starts downloading
  readonly switchToNew: Effect<void, UpdateError>; // switches to the downloaded version now
  readonly status: Stream<Status>;                 // what is happening, from any page, at any time
}>() {}

type Checked = Latest | Downloading { version } | Downloaded { version } | StoreUpdate { version, needsBuild };
type Status  = Idle | Checking | Downloading { version, done, total } | Downloaded { version } | Failed { why };
```

Its tag lives in `@kestack/web-platform/updates`. Each platform's `start`
gives its Layer: `WebApp.start` the web one, `MobileApp.start` and
`DesktopApp.start` their own. An app reads `Updates` and never knows which
platform it is on.

## The rules, the same everywhere

1. **At rest the app holds one version: the one it runs.** It is stored
   whole, so the app works offline.
2. **A newer version downloads by itself, beside the running one.** The
   platform finds it when the app starts, and `check` finds it now.
3. **A version is complete or not used.** A file counts once its checksum
   matches; a version missing one file never runs. A stopped download picks
   up where it left off: a file already held with the right checksum is not
   fetched again.
4. **The switch happens when the app calls `switchToNew`, or on the next
   start.** Switching reloads every page of the app, so a page and the files
   it runs are always one version. The old version is deleted after the
   switch.
5. **Progress belongs to the download, not to `check`.** `status` shows it
   on any page, including one opened after the download began.
6. **There is no rollback and no reset.** On the web a version only takes
   over once complete. On mobile and the desktop, a version that fails to
   start is dropped, and the app runs the bundle it shipped with.

An app that wants updates without asking calls `check` on a timer and
`switchToNew` at a quiet moment. A settings screen shows `status`, with a
button for each.

## One manifest

The build writes `/__manifest.json`: the app's id, its version, when it was
built, every file of the bundle with its sha256 and size, and for mobile and
the desktop the oldest native build that can run it (`needsBuild`). The site
serves one version, the latest; a native app downloads its files from where
the web serves them.

The service worker carries its own version's file list, written by the same
build step, so the two never disagree.

## On the web

The browser runs the service worker's lifecycle; Kabuki's PWA owns the
worker, and `Updates` reports on it.

- **First visit:** the worker installs, downloads every file, and takes over
  at once. From then on the app works offline.
- **A new version:** the browser looks for a changed `/sw.js` on every page
  load, and when `check` asks. The new worker downloads its files while it
  installs, telling every open page its progress, then waits.
- **Switching:** `switchToNew` tells the waiting worker to take over, and
  every tab reloads. When every tab is closed, the browser starts the
  waiting version on the next open.

Rules for the worker:

- One address, `/sw.js`, so a fixed worker always reaches every device.
- It serves only its own version, and downloads only while it installs.
- It never takes over by itself, except on the first install.
- It deletes other versions' files only after it has taken over.
- Each rule has a test in a real browser.

## On mobile and the desktop

No service worker. The bundle the app shipped with is always there; a
downloaded version sits in the app's data folder, with a marker written once
its last file is checked. The app is served from one or the other: by
Capacitor's local server on mobile, and on the desktop by the scheme the
app names in its config, which also opens its deep links.

- **Launch:** run the downloaded version if it is complete, otherwise the
  built-in one, then check for a newer version.
- **`check`:** read the manifest. A version that needs a newer native build
  answers `StoreUpdate`. Otherwise download the changed files into a new
  folder, checking each against its sha256; unchanged ones are copied from
  the running version. A file that does not match means the site moved on:
  start again from the new manifest.
- **`switchToNew`:** point the app at the new folder and reload the web
  view. The native side keeps running.

## Why

- **One model** means one settings screen, one banner and one set of words,
  whatever the platform.
- **The web already works this way.** A worker downloads while it installs,
  and the browser makes that all or nothing. Kabuki's worker already resumes
  a download and checks for updates; it gains progress.
- **Native follows the web,** not the other way round, so neither fights its
  platform.

## Considered options

- **Let the app hold off the download** (a `download` step): rejected. On
  the web it needs a worker address per version, which no fix can ever
  reach, or a worker that installs empty and breaks offline when every tab
  closes.
- **A `reset`**: left out. No app needs it, and the broken cases above are
  covered without it. It can be added later without breaking anything.
- **Progress as part of `check`**: rejected. A download outlives the page
  that started it.
- **Keep every version on the site** (`/__app/<version>/`): rejected. A
  download that meets a newer version starts again, which is simpler than
  keeping old files and knowing when they can go.
- **Keep the last version for a rollback**: rejected. One version at rest is
  simpler, and the shipped bundle is the floor.

## Consequences

- `ShellUpdate` and `minBuild` in the app's config go; the manifest's
  `needsBuild` and `StoreUpdate` replace them.
- The site keeps no old versions. A native app that is offline or behind
  simply downloads the latest when it can.
- The web side is built first. The mobile and desktop Layers come with
  their bundled apps (ADR 0027).
