# @kestack/plugin-app-update

## 2.0.1

### Patch Changes

- [`fea935d`](https://github.com/pkishorez/monorepo/commit/fea935d588d3a75db275cdedd00185ddc8536f48) Thanks [@pkishorez](https://github.com/pkishorez)! - A new plugin: the native app around the page, as `appUpdateLayer` for `AppUpdate`. It says the app's version, build, channel (`Store`, `Testing` or `Development`) and the plugins it was built with; checks the App Store or Google Play for a newer app; and opens the app's store page.

  2.0.0: `appUpdateLayer` gives `Available` with `info`, `check` and `openStore`, or `Unavailable` with a `reason`, `Browser` or `AppLacksPlugin`.

  `AppUpdate` is declared here, with its Layer as `AppUpdate.layer` in place of `appUpdateLayer`; `pluginsFit` is gone. The native plugin is unchanged.

- Updated dependencies [[`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/desktop-platform@0.0.3
  - @kestack/web-platform@0.0.9
