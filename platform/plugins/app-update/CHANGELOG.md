# @kestack/plugin-app-update

## 2.0.1

### Patch Changes

- [`fea935d`](https://github.com/pkishorez/monorepo/commit/fea935d588d3a75db275cdedd00185ddc8536f48) Thanks [@pkishorez](https://github.com/pkishorez)! - **Minor**

  - A new plugin, the native app around the page: `AppUpdate`, with its Layer `AppUpdate.layer`, is `Available` with `info`, `check` and `openStore`, or `Unavailable` with a `reason`. `info` is the app's version, build, channel and plugins, `check` asks the App Store or Google Play for a newer app, and `openStore` opens its page there.

- Updated dependencies [[`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/desktop-platform@0.0.9
  - @kestack/web-platform@0.0.9
