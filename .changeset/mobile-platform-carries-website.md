---
'@kestack/mobile-platform': patch
---

The apps carry the website: `kestack-mobile sync` copies the built website from `dist/` (or `--dist`) and serves it at `kestack-page.invalid`, and writes the site updates come from as `plugins.Kestack.url`. The live `server.url`, the offline page, App-Bound Domains and `mobile.pages` are gone; `patch` takes `WKAppBoundDomains` out of `Info.plist`.
