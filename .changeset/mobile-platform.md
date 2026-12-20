---
'@kestack/mobile-platform': patch
---

**Breaking:** the package is now `@kestack/mobile-platform`, in place of `@kestack/mobile-shell`. Its CLI reads `app.config.ts`, whose `mobile` part is made with `defineMobile` from `@kestack/mobile-platform/config`, in place of `shell.config.ts`.
