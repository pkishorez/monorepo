---
'@kestack/plugin-background-download': patch
'@kestack/plugin-notifications': patch
---

Two additions for apps that copy downloads and open from a notification.

- `BackgroundDownload.read(id, offset, length)` gives a piece of a finished download as bytes, with `eof`, so a page can copy a large file somewhere of its own in pieces without holding it all in memory.
- `Notifications`: a note takes an optional `data`, and `Ready.tapped` gives the `data` of each notification the person taps, including the one that opened the app.
