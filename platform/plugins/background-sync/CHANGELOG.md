# @kestack/plugin-background-sync

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`37d4828`](https://github.com/pkishorez/monorepo/commit/37d4828ccaca1871968afcec11bb1a82df7bf39a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: a durable HTTP outbox. `BackgroundSync` sends each queued request at least once, with an `Idempotency-Key`, through the service worker in a PWA, `URLSession` on iOS and WorkManager on Android. Where nothing can send in the background, it sends while the page is open and says why.
- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/web-platform@0.0.7
