# @kestack/plugin-downloads

Files an app downloads and keeps, as an Effect Layer: started, paused, resumed, listed live and opened the same way on every platform, and going on while the iOS and Android apps are in the background.

## Big picture

An app that works offline needs files on the device: an app's code, a film,
a book. This package is one Effect service, `Downloads`, that gets them and
keeps them. `start` takes an `id` you choose and a `url`; every other call
takes the `id`. `list` is a stream of the whole list, given at once and again
at each change, so a screen draws what it gives and keeps nothing itself.

The files are the app's own: in the iOS and Android apps they are real files
the system never clears, and downloads go on while the app is in the
background. In a browser they are in the site's private storage, and a
download runs only while a page of the site is open; it carries on by itself
at the next visit. `support` says which: `Background`, or `WhileOpen` with a
`reason`.

A download that was cut or paused carries on from where it stopped when the
server answers `Range`, and starts over when it does not or when the file
changed. What each platform guarantees, and where it stops, is in
[docs/platforms.md](./docs/platforms.md); how the parts fit is in
[docs/story.md](./docs/story.md). Why every plugin has this shape is in
[docs/plugins.md](../../../docs/plugins.md). The browser's files are kept
with [`@kestack/opfs-files`](../../../foundation/web/opfs-files).

## Install

```sh
pnpm add @kestack/plugin-downloads @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps. An app built
  before this package was added downloads as a browser does, and says
  `WhileOpen`, `AppLacksPlugin`.
- `@kestack/web-platform`: picks the version and says where the page runs.
- `effect`: the service, its calls and its list are Effect values.

## Exports

### `@kestack/plugin-downloads`

| Export             | What it does                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `Downloads`        | The service: `support`, `start`, `pause`, `resume`, `remove`, the live `list`, `url`, `file` and `read`. |
| `Downloads.layer`  | Provides it: the native plugin in the apps, the page itself in a browser.                                |
| `Download`         | The Schema of one download: its `id`, `url`, `title` and `status`.                                       |
| `DownloadStatus`   | `Downloading` or `Paused` with `done` of `total`, `Done` with its `size`, or `Failed` with `why`.        |
| `DownloadsSupport` | `Background`, or `WhileOpen` with a `reason`: `Browser` or `AppLacksPlugin`.                             |
| `DownloadsError`   | Why a call could not do what it was asked: `NotFound`, `NotDone` or `Failed`.                            |

### `@kestack/plugin-downloads/fake`

| Export      | What it does                                                                                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `downloads` | The whole service as a Kabuki Fake, for a FakeWorld: `HoldDownloads`, `BreakDownloads`, `FillDevice` and `BreakRemoving`, and one control to undo each. Needs `@kestack/kabuki`. |

## Usage

### Download a film and show how far it is

```ts
import { Downloads } from '@kestack/plugin-downloads';
import { Effect, Stream } from 'effect';

const film = Effect.gen(function* () {
  const downloads = yield* Downloads;
  yield* downloads.start({
    id: 'film',
    url: 'https://files.example.app/film.mp4',
    title: 'The film',
  });
  yield* downloads.list.pipe(
    Stream.runForEach((list) => Effect.log(list.map(({ status }) => status))),
  );
});

Effect.runFork(film.pipe(Effect.provide(Downloads.layer)));
```

- `start` with an `id` it knows never downloads twice: one that is running or
  done is left as it is, and one that is paused or failed carries on.
- `start` again with a new `url` when a file has moved: what is running goes on
  from the new address. The iOS app starts over there.
- A finished download forgets the query of its `url`, where a key often is.
- `total` is `null` until the server says how long the file is.
- Give `sha256` to have the file checked before it is `Done`.

### Open what was downloaded

```ts
const open = Effect.gen(function* () {
  const downloads = yield* Downloads;
  const address = yield* downloads.url('film');
  const film = yield* downloads.file('film');
  const code = yield* downloads.read('app');
  return { address, film, code };
});
```

- `url` is an address for a `<video>`, an `<img>` or `fetch`, for this run of
  the app only: ask again after a restart, and never keep it.
- `file` is a `Blob`, to give to a frame or a worker, which cannot open `url`.
  In a browser it is the saved file itself, read only as it is used.
- `read` gives the bytes. It puts the whole file in memory, so use `url` for
  anything large.
