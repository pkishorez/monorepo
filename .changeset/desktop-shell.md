---
'@kestack/desktop-shell': patch
---

The desktop shell of a kestack app: an Electron window on its live site, made from its one `shell.config.ts`.

- `kestack-desktop dev`, `build` and `package` build the app into `.shell/desktop`, run it with Electron, or make the app a person installs, registered for the app's scheme.
- The main process runs the `desktop` half of every capability the app depends on. The page reaches them only through `kestackShell`, which `plugin()` in `@kestack/web-platform/capabilities` uses.
- `desktopPlugin` writes a capability's desktop version of its plugin contract.
- The window stays on the site's origin, only the site is granted permissions, and the shell shows its own page when the first launch finds no network.
