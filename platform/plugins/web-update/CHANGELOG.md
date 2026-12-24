# @kestack/plugin-web-update

## 1.0.1

### Patch Changes

- [`e3fafb4`](https://github.com/pkishorez/monorepo/commit/e3fafb4242eea7a9553a61a0d72f1d4bea36f22c) Thanks [@pkishorez](https://github.com/pkishorez)! - A new plugin, at 1.0.0: `WebUpdate`, the app's website kept up to date, with `WebUpdate.layer`. In a browser it reports on the service worker. In the iOS, Android and desktop apps it checks the site at launch, downloads a newer version and checks every file, opens it on the next launch or with `switchToNew`, keeps one downloaded version, and refuses one whose plugins do not fit the app's: `NeedsNewerApp`.

  Switching to a new version on iOS and Android reloads the page the app is on, as the web and desktop already did, in place of opening the app's first page.

- Updated dependencies [[`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`4e2ed18`](https://github.com/pkishorez/monorepo/commit/4e2ed18c7449581a24fc73e24a6de72b111c9f92), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/desktop-platform@0.0.3
  - @kestack/web-platform@0.0.9
  - @kestack/kabuki@0.0.8
