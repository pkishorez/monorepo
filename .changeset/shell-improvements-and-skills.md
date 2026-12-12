---
'@kestack/web-platform': patch
'@kestack/mobile-shell': patch
'@kestack/desktop-shell': patch
'@kestack/plugin-haptics': patch
'@kestack/plugin-notifications': patch
'@kestack/plugin-location': patch
'@kestack/plugin-share': patch
'@kestack/plugin-background-download': patch
'@kestack/plugin-background-sync': patch
---

- Walk transitive dependencies in `pluginHalves` and export `pluginPackages` with native mobile requirement metadata (`capacitor`, `ios.plistKeys`, `android.permissions`).
- Add optional `icon`, `updateUrl`, and `desktop` settings (window dimensions, permission allowlist, macOS category) to `ShellConfig` and render an update link in `ShellUpdate` when `updateUrl` is set.
- Add `kestack-mobile init` and `kestack-mobile patch` commands, and validate required direct Capacitor dependencies (`@capacitor/app`, plugin-declared Capacitor packages, and transitive Capacitor plugins) during `init` and `sync`.
- Harden `@kestack/desktop-shell` for production distribution with `onQuit` plugin cleanup, explicit permission allowlisting, configurable window size/icon/category, and `--platform`, `--arch`, `--sign` / notarization packaging options.
- Add end-to-end `SKILL.md` guides to `@kestack/mobile-shell` and `@kestack/desktop-shell`.
