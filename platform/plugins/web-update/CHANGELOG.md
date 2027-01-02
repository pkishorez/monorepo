# @kestack/plugin-web-update

## 1.0.1

### Patch Changes

- [`e3fafb4`](https://github.com/pkishorez/monorepo/commit/e3fafb4242eea7a9553a61a0d72f1d4bea36f22c) Thanks [@pkishorez](https://github.com/pkishorez)! - **Minor**

  - A new plugin: `WebUpdate`, the app's website kept up to date, with `WebUpdate.layer`. In a browser it reports on the service worker. In the iOS, Android and desktop apps it checks the site at launch, downloads a newer version and checks every file, and opens it on the next launch or with `switchToNew`.
  - It refuses a version whose plugins do not fit the app's: `NeedsNewerApp`.
  - Switching to a new version reloads the page the app is on.

- Updated dependencies [[`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/desktop-platform@0.0.9
  - @kestack/kabuki@0.0.9
  - @kestack/web-platform@0.0.9
