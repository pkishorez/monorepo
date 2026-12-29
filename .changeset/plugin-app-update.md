---
'@kestack/plugin-app-update': patch
---

**Minor**

- A new plugin, the native app around the page: `AppUpdate`, with its Layer `AppUpdate.layer`, is `Available` with `info`, `check` and `openStore`, or `Unavailable` with a `reason`. `info` is the app's version, build, channel and plugins, `check` asks the App Store or Google Play for a newer app, and `openStore` opens its page there.
