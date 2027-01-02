# @kestack/plugin-downloads

## 1.0.1

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`2f78a98`](https://github.com/pkishorez/monorepo/commit/2f78a987e54ac03ccde9009ce67b60da1df1a959) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Minor**

  - A new plugin: `Downloads`, files an app downloads and keeps, with `start`, `pause`, `resume`, `remove`, and `list`, a stream of the whole list at each change. `url` opens a file in a player, `file` gives it as a `Blob` and `read` its bytes.
  - In the iOS and Android apps downloads go on in the background, into files the system never clears. In a browser they run while a page is open and carry on at the next visit.
  - `start` again with a new `url` goes on from a file's new address. Removing a file stops its download in every open page.
  - `@kestack/plugin-downloads/fake` is the same service for a Kabuki FakeWorld.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/kabuki@0.0.9
  - @kestack/web-platform@0.0.9
  - @kestack/opfs-files@0.0.0
