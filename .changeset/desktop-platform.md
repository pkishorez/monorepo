---
'@kestack/desktop-platform': patch
---

**Minor**

- The first release on npm: the desktop app of a kestack website, in Electron. Inside this repo it was `@kestack/desktop-shell`.
- `defineDesktop`, from `@kestack/desktop-platform/config`, makes the `desktop` part of an app's `app.config.ts`, in place of `shell.config.ts`.
- The app carries the website: `kestack-desktop` copies the built website from `dist/` (or `--dist`) and serves it at `app://<id>/`. A desktop plugin gets `website` in its context, with `serve(folder)` to serve a downloaded version, and `carried`, the version of each plugin the app is built with.
- It needs `electron` `>=45.8.2`.
