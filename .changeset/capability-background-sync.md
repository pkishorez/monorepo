---
'@kestack/capability-background-sync': patch
---

A new package: a durable HTTP outbox. The `BackgroundSync` Effect service queues requests and sends each at least once, with an `Idempotency-Key`, retrying with backoff. In a PWA it uses Background Sync in the service worker, falling back to sending while the page is open. In a Capacitor app it uses background `URLSession` uploads on iOS and WorkManager on Android.
