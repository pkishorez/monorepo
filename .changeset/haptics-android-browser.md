---
'@kestack/connect-cloud': patch
'@kestack/plugin-haptics': patch
---

Connect buzzes in Android's browsers. The Hub, and an app's page inside it, gave touch feedback only in the iOS and Android apps, even where the browser can vibrate. `Haptics.support` is now `VibrateOnly` only on Android: Chrome on a desktop has the Vibration API too, but nothing to move.
