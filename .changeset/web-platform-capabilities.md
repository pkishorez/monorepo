---
'@kestack/web-platform': patch
---

Capabilities and shells: one web app that also runs inside an iOS, Android or desktop shell.

- `@kestack/web-platform/capabilities` holds what a capability package builds on. `platform()` says where the page runs: `web`, `ios`, `android` or `desktop`. `plugin(name, { web })` gives a capability's Effect service the version of its plugin for there: Capacitor's native plugin on iOS and Android, the desktop shell's main process on desktop, and the web version, loaded only where it runs, everywhere else.
- `@kestack/web-platform/shell/config` holds `defineShell`, which describes an app's shells once in its `shell.config.ts`: their id, name, live URL, `build` and `minBuild`.
- `@kestack/web-platform/shell` holds `ShellUpdate`, a line that asks to update an installed app older than the site's `minBuild`, and `installedBuild` and `shellBehind` beneath it.
- The PWA's worker starts the `worker` half of every capability the app depends on, which each capability names in its package.json under `kestack.capability`. `pwa.plugins` is now only for worker plugins that are not capabilities.
