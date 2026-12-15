---
'@kestack/connect-shell': patch
---

Connect's iOS and Android apps, made with `@kestack/mobile-shell`. They load the live Hub, so a deploy reaches them at once, and work offline after the first launch.

- They sign in through the system's sheet.
- `ios:preview <N>` puts a pull request's preview on an iPhone as an app of its own, with an amber icon.
- They take links other apps share, and downloads go on with Connect closed.
