---
'@kestack/capability-background-download': patch
---

A new package: large downloads that finish while the app sleeps. The `BackgroundDownload` Effect service is the same on every platform. In a PWA it uses Background Fetch in the service worker, falling back to a download that runs only while the page is open. In a Capacitor app it uses a background `URLSession` on iOS and `DownloadManager` on Android.
