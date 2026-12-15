---
'@kestack/plugin-background-sync': patch
---

New: a durable HTTP outbox. `BackgroundSync` sends each queued request at least once, with an `Idempotency-Key`, through the service worker in a PWA, `URLSession` on iOS and WorkManager on Android. Where nothing can send in the background, it sends while the page is open and says why.
