---
'@kestack/plugin-local-pages': patch
---

New: web pages an app downloads, keeps on disk and serves itself, on iOS and Android.

- `install` checks every file of a bundle by size and SHA-256 before it replaces the current version.
- Each bundle has its own secure origin, under the app's own hostname `kestack-page.invalid`, so iOS keeps its storage. `useHub` serves one as the app's own pages.
- The launch screen stays until the page calls `shown`, 3 seconds at most.
