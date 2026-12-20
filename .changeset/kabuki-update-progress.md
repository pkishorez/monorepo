---
'@kestack/kabuki': patch
---

A service worker tells every open page how far it has downloaded a newer build, and answers which build it holds with each file's size. The page's Status gains `UpdateDownloading` and `UpdateFailed`, `versionOf` asks a worker its version, and `pwaClient` is the page's one PWA client as an Effect.
