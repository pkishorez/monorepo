# auth-worker

## 0.0.3

### Patch Changes

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/mobile-platform@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/auth-toolkit@0.0.8

## 0.0.1

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - The one Auth Worker every kestack app signs in through now deploys from this monorepo, to auth.kishore.app. Its database and secret carry over.

  - The Hybrid and Connect phone apps sign in through the system's sheet, and an app that serves its own pages signs in as a Device, from `kestack-page.invalid`.
  - The sign-in pages are a static app that opens offline.
  - Staging and previews have their own Auth Worker at auth.kestack.dev, with its own accounts.
  - A deploy that would replace or delete its database or secret fails.
  - `pnpm -F auth-worker dev` runs one local Auth Worker for every worktree.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
