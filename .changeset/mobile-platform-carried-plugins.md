---
'@kestack/mobile-platform': patch
---

`kestack-mobile sync` writes the version of each Capacitor plugin the app carries into `capacitor.config.json`, under `plugins.Kestack.plugins`, for `@kestack/plugin-app-update` to report. `defineMobile` drops `minBuild` and `updateUrl`.
