---
'@kestack/plugin-background-download': patch
---

New: large downloads that finish while the app sleeps, through Background Fetch in a PWA, `URLSession` on iOS, `DownloadManager` on Android and the main process on desktop.

- `BackgroundDownload.support` is `Background`, or `WhileOpen` with the reason.
- `list` gives the newest download first.
- `read` gives a finished file in pieces, so a page can copy a large one without holding it all in memory.
- On iOS, `start` takes `whenDone`, a notification shown when the download finishes with the app closed.
