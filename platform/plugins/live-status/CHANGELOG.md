# @kestack/plugin-live-status

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8
  - @kestack/desktop-shell@0.0.2

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: ongoing status outside the app, as an Effect service. `LiveStatus` shows progress, a status, a timer or a list as a Live Activity on iOS, a Live Update or an ongoing notification on Android, a floating pill on desktop, and a stream in the page on the web.

  - Entries that share a `group` fold into one summary.
  - An iPhone that is too old, or has Live Activities turned off, gets a notification when the work finishes or fails.

- Updated dependencies [[`690de5c`](https://github.com/pkishorez/monorepo/commit/690de5c25768ef3ce2bb4927e5bdc3387a9798c9), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/desktop-shell@0.0.1
  - @kestack/web-platform@0.0.7
