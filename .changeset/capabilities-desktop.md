---
'@kestack/capability-auth-session': patch
'@kestack/capability-background-download': patch
'@kestack/capability-background-sync': patch
---

Capabilities on the desktop, and the platform picks their code.

- Each service gets its plugin from `plugin()` in `@kestack/web-platform/capabilities`, which picks the native, desktop or web version. `@kestack/web-platform` is a new peer dependency.
- `@kestack/capability-auth-session/desktop` signs in through the system browser, coming back on the app's scheme. `accounts({ url, shell })` is auth-toolkit's `browser()` with the sign-in sheet wired in for any shell.
- `@kestack/capability-background-download/desktop` downloads in the desktop shell's main process, with the app's cookies, and carries on after a relaunch.
- Background sync no longer claims background support where the browser refuses a sync registration, as Electron does.
- The worker and desktop halves are named under `kestack.capability` in package.json, so an app's PWA and desktop shell find them.
