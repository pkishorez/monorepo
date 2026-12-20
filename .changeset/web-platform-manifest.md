---
'@kestack/web-platform': patch
---

`app()` writes `/__manifest.json` for an app with an `app.config.ts`: its id, version, build time, every file with its sha256 and size, and each native part's `needsBuild`. `AppManifest` in `updates` is its schema. `Version` gains `builtAt` and `downloadedAt`, and `AppConfig`'s `mobile` and `desktop` are typed `NativeBuilds`.
