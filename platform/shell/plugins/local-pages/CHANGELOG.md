# @kestack/plugin-local-pages

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8

## 0.0.1

### Patch Changes

- [#165](https://github.com/pkishorez/monorepo/pull/165) [`a5f3a2a`](https://github.com/pkishorez/monorepo/commit/a5f3a2aa17d202a267d64b48370eb3c3f081eaf7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: web pages an app downloads, keeps on disk and serves itself, on iOS and Android.

  - `install` checks every file of a bundle by size and SHA-256 before it replaces the current version.
  - Each bundle has its own secure origin, under the app's own hostname `kestack-page.invalid`, so iOS keeps its storage. `useHub` serves one as the app's own pages.
  - The launch screen stays until the page calls `shown`, 3 seconds at most.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/web-platform@0.0.7
