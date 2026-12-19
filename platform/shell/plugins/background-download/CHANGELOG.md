# @kestack/plugin-background-download

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8
  - @kestack/opfs-files@0.0.0
  - @kestack/desktop-shell@0.0.2
  - @kestack/plugin-live-status@0.0.2

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`2875d20`](https://github.com/pkishorez/monorepo/commit/2875d2045a2f829d82db4852c7b5bf9053615154) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: large downloads that finish while the app sleeps, through Background Fetch in a PWA, `URLSession` on iOS, `DownloadManager` on Android and the main process on desktop.

  - `BackgroundDownload.support` is `Background`, or `WhileOpen` with the reason.
  - `list` gives the newest download first.
  - `read` gives a finished file in pieces, so a page can copy a large one without holding it all in memory.
  - On iOS, `start` takes `whenDone`, a notification shown when the download finishes with the app closed.

- Updated dependencies [[`690de5c`](https://github.com/pkishorez/monorepo/commit/690de5c25768ef3ce2bb4927e5bdc3387a9798c9), [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/desktop-shell@0.0.1
  - @kestack/plugin-live-status@0.0.1
  - @kestack/web-platform@0.0.7
  - @kestack/opfs-files@0.0.0
