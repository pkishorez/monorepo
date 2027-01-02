# @kestack/mobile-shell

## 0.0.9

### Patch Changes

- [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb) Thanks [@pkishorez](https://github.com/pkishorez)! - **Minor**

  - The first release on npm: the iOS and Android apps of a kestack website, in Capacitor. Inside this repo it was `@kestack/mobile-shell`.
  - `defineMobile`, from `@kestack/mobile-platform/config`, makes the `mobile` part of an app's `app.config.ts`, in place of `shell.config.ts`.
  - The apps carry the website: `kestack-mobile sync` copies the built website from `dist/` (or `--dist`), and writes where updates come from and the version of each native plugin the app carries.
  - `MOBILE_ORIGINS` and `OWN_HOSTNAME`, from `@kestack/mobile-platform/config`, are where the website runs inside the apps, for the Auth Worker.
  - On iOS only the app's own page can call a plugin, as on Android: a page in an `<iframe>` cannot.
  - It needs `@capacitor/cli` `^9.2.1`.

- Updated dependencies [[`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/web-platform@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`aee24a7`](https://github.com/pkishorez/monorepo/commit/aee24a7c48898304ce5e1fb171f049bb3c2e80ad) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the iOS and Android shells of a kestack app, made from its one `shell.config.ts`.

  - `kestack-mobile init` sets both projects up, `patch` adds the sign-in scheme, App-Bound Domains and permissions, and `sync` writes Capacitor's config and checks the projects against yours.
  - The shells load the live site, or a folder of the app's own pages with `mobile.pages`, served at `kestack-page.invalid`.
  - An iOS project may hold an extension, such as a widget.
  - An iOS bundle id may end in a build setting, so one project makes a preview app beside the real one.
  - A `SKILL.md` guides an agent through it.
  - The shell tells the page how much the keyboard covers as it starts to move, and never resizes the web view, on iOS and Android alike, so the page makes the room and its header stays still. Add `@capacitor/keyboard` to the app's dependencies and run `kestack-mobile patch`, which sets Android's main activity to `adjustNothing`.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/web-platform@0.0.7
