---
'@kestack/auth-toolkit': patch
'auth-worker': patch
---

The auth pages read the Pages API through one Replica Single per page. Home is kept on the device and drawn at once on a later visit, then read again behind a quiet bar; signing out clears it. Every page has an error and an offline state with Try again. The pages are a PWA: the Service Worker keeps the App Shell and never the API's answers, and a newer version asks to reload.
