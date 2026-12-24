# @kestack/desktop-shell

## 0.0.3

### Patch Changes

- [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb) Thanks [@pkishorez](https://github.com/pkishorez)! - **Breaking:** the package is now `@kestack/desktop-platform`, in place of `@kestack/desktop-shell`. Its CLI and main process read `app.config.ts`, whose `desktop` part is made with `defineDesktop` from `@kestack/desktop-platform/config`, in place of `shell.config.ts`.

  A desktop plugin's context has `carried`: the version of each plugin with a desktop half the app is built with. `defineDesktop` drops `minBuild`; `updateUrl` is the download page `AppUpdate.openStore` opens.

  The desktop app carries the website: `kestack-desktop` copies the built website from `dist/` (or `--dist`) and serves it at `app://<id>/`. A desktop half gets `website` in its context, with `serve(folder)` to serve a downloaded version. The live site and the offline page are gone.

  Published to npm, as `@kestack/desktop-platform`.

- Updated dependencies [[`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/web-platform@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`690de5c`](https://github.com/pkishorez/monorepo/commit/690de5c25768ef3ce2bb4927e5bdc3387a9798c9) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the desktop shell of a kestack app, an Electron window on its live site, made from the app's one `shell.config.ts`.

  - `kestack-desktop dev`, `build` and `package` run it or make the app a person installs, signed and notarized when asked.
  - It runs the `desktop` half of every plugin the app depends on, and closes each one as the app quits.
  - The window stays on the site's origin, and only that site is granted the permissions the config allows.
  - Set the window's size, icon and category in the config.
  - A `SKILL.md` guides an agent through it.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/web-platform@0.0.7
