---
'@kestack/mobile-platform': patch
---

**Breaking:** the package is now `@kestack/mobile-platform`, in place of `@kestack/mobile-shell`. Its CLI reads `app.config.ts`, whose `mobile` part is made with `defineMobile` from `@kestack/mobile-platform/config`, in place of `shell.config.ts`.

`kestack-mobile sync` writes the version of each Capacitor plugin the app carries into `capacitor.config.json`, under `plugins.Kestack.plugins`, for `@kestack/plugin-app-update` to report. `defineMobile` drops `minBuild` and `updateUrl`.

The apps carry the website: `kestack-mobile sync` copies the built website from `dist/` (or `--dist`) and serves it at `kestack-page.invalid`, and writes the site updates come from as `plugins.Kestack.url`. The live `server.url`, the offline page, App-Bound Domains and `mobile.pages` are gone; `patch` takes `WKAppBoundDomains` out of `Info.plist`.

Published to npm, as `@kestack/mobile-platform`.
