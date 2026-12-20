---
'@kestack/desktop-platform': patch
---

The desktop app carries the website: `kestack-desktop` copies the built website from `dist/` (or `--dist`) and serves it at `app://<id>/`. A desktop half gets `website` in its context, with `serve(folder)` to serve a downloaded version. The live site and the offline page are gone.
