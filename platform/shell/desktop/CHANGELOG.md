# @kestack/desktop-shell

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
