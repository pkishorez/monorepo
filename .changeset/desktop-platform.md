---
'@kestack/desktop-platform': patch
---

**Breaking:** the package is now `@kestack/desktop-platform`, in place of `@kestack/desktop-shell`. Its CLI and main process read `app.config.ts`, whose `desktop` part is made with `defineDesktop` from `@kestack/desktop-platform/config`, in place of `shell.config.ts`.

A desktop plugin's context has `carried`: the version of each plugin with a desktop half the app is built with. `defineDesktop` drops `minBuild`; `updateUrl` is the download page `AppUpdate.openStore` opens.

The desktop app carries the website: `kestack-desktop` copies the built website from `dist/` (or `--dist`) and serves it at `app://<id>/`. A desktop half gets `website` in its context, with `serve(folder)` to serve a downloaded version. The live site and the offline page are gone.

Published to npm, as `@kestack/desktop-platform`.
