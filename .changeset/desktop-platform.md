---
'@kestack/desktop-platform': patch
---

**Breaking:** the package is now `@kestack/desktop-platform`, in place of `@kestack/desktop-shell`. Its CLI and main process read `app.config.ts`, whose `desktop` part is made with `defineDesktop` from `@kestack/desktop-platform/config`, in place of `shell.config.ts`.
