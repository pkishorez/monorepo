---
'@kestack/web-platform': patch
---

`platform()` answers one tagged union of where the page runs: `IosApp`, `AndroidApp`, `DesktopApp` with its `os`, an installed `Pwa` or a `Browser` tab, each with its `device`. `Shell`, `Os`, `Unavailable` and `unavailable` are gone; match the union with Effect's `Match.valueTags`.
