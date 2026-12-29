---
'@kestack/mobile-platform': patch
---

**Minor**

- The first release on npm: the iOS and Android apps of a kestack website, in Capacitor. Inside this repo it was `@kestack/mobile-shell`.
- `defineMobile`, from `@kestack/mobile-platform/config`, makes the `mobile` part of an app's `app.config.ts`, in place of `shell.config.ts`.
- The apps carry the website: `kestack-mobile sync` copies the built website from `dist/` (or `--dist`), and writes where updates come from and the version of each native plugin the app carries.
- `MOBILE_ORIGINS` and `OWN_HOSTNAME`, from `@kestack/mobile-platform/config`, are where the website runs inside the apps, for the Auth Worker.
- On iOS only the app's own page can call a plugin, as on Android: a page in an `<iframe>` cannot.
- It needs `@capacitor/cli` `^9.2.1`.
