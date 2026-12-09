---
'@kestack/web-platform': patch
'@kestack/desktop-shell': patch
'@kestack/plugin-auth-session': patch
'@kestack/plugin-background-download': patch
'@kestack/plugin-background-sync': patch
---

Each plugin says what it can do where the page runs, as its own tagged union.

- `platform()` from `@kestack/web-platform/plugins` is now `{ shell, os }`, with `Platform`, `Shell` and `Os` Schemas. `Unavailable` and `unavailable()` give every plugin the same variant for where it cannot work: a reason of its own and the platform.
- `desktopPlugin(name, make, { os })` runs a desktop version on those operating systems only; elsewhere the shell never makes it. The page's `kestackShell` says the OS.
- `AuthSession.support` is a `Sheet`, which carries `open`, or `Unavailable` for `Browser` or `AppLacksPlugin`. `open` is no longer on the service, and `AuthSessionError` has no `Unsupported` reason.
- `BackgroundDownload.support` is `DownloadSupport`: `Background` with `via`, or `WhileOpen` with a `reason`. `DownloadError` has no `Unsupported` reason; a device without storage fails `Failed`.
- `BackgroundSync.support` is `SyncSupport`, the same two cases.
