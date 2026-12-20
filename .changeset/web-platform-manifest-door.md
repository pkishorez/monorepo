---
'@kestack/web-platform': patch
---

The `updates` and `app-update` doors are gone: `WebUpdate` is in `@kestack/plugin-web-update`, and `AppUpdate` in `@kestack/plugin-app-update`. A new door, `manifest`, gives `AppManifest`, `MANIFEST_PATH` and `ManifestFile`; the manifest names its `entry`, the page that opens every path. `app/website` gives `copyWebsite`, which copies the built website into a native app. `Pwa` registers no service worker in a native app.
