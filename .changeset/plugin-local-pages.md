---
'@kestack/plugin-local-pages': patch
---

A new package: web pages an app downloads, keeps on disk and serves itself, as an Effect service. `LocalPages.support` is `Local` in the iOS app (a `WKURLSchemeHandler` at `kestack-page://<name>/`, added by `LocalPagesViewController`) and the Android app (its `WebViewClient`, at `https://<name>.kestack-page.invalid/`): `install` checks every file of a bundle's manifest by size and SHA-256 before it replaces the current version, `list`, `remove`, `urlFor`, and `useHub` serves one bundle as the app's own pages with the native bridge. On iOS only the main frame can reach Capacitor's bridge. Everywhere else it is `Unavailable` with the reason.
