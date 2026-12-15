# An app and the pages it serves are one site

Status: accepted. Changes the addresses in
[ADR 0022](0022-a-native-app-may-serve-the-site-it-installed.md); the rest of
it stands.

An app that serves its own pages serves them at the hostname
`kestack-page.invalid`, and each page it frames at
`<name>.kestack-page.invalid`:

| Platform | The app                            | A framed page                                |
| -------- | ---------------------------------- | -------------------------------------------- |
| iOS      | `capacitor://kestack-page.invalid` | `kestack-page://<name>.kestack-page.invalid` |
| Android  | `https://kestack-page.invalid`     | `https://<name>.kestack-page.invalid`        |

**Why.** Framed pages lost their OPFS on iOS, so a Plugin that had been opened
said its Computer was away. WebKit deletes the storage of a site nobody has
tapped. It counts a tap in a frame for the top page's site, never the frame's,
and looks at most once an hour. At `capacitor://localhost` and
`kestack-page://todos` the two were different sites, so every page was cleared
an hour after the last tap: the first open could still show its rows, the next
had none. Under one parent they are one site, and a tap anywhere keeps it all.

Each page is still an origin of its own, so no page reads another's storage.

**Measured** on iOS 18.0, 27.0 and 27.1 simulators, with the real todos page on
27.0. An hour after the last tap the old addresses lost OPFS and the Cache API
every time, and pages under one parent kept them. Android's WebView kept
everything either way. Not yet measured on an iPhone.

## Considered options

- **`<name>.localhost`, with the app still at `capacitor://localhost`**:
  rejected. WebKit takes `todos.localhost` for a site of its own.
- **IndexedDB in place of SQLite on OPFS**: rejected. A framed page on another
  origin still loses IndexedDB and localStorage at every launch on iOS.
- **`navigator.storage.persist()`**: rejected. WebKit refuses it to a framed
  page on another origin, and refused it to the app's own page too.

## Consequences

- What an app kept at the old addresses is left behind: it signs in once more
  and downloads its pages' data again.
- A backend must allow the new origins before such an app is installed.
- Storage is still the system's to clear, so a page keeps only copies of what
  it can fetch again.
