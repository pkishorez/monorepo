---
'@kestack/plugin-haptics': patch
---

Haptics is one call: `play` a pattern by name, `light`, `medium` and `heavy` taps or `success` and `error` outcomes, each a run of taps 70ms apart from one table every platform follows. `available` says whether anything can be felt; `support`, `selection` and raw `vibrate` are gone.

Haptics plays each pattern natively in one call, from its own iOS and Android code instead of `@capacitor/haptics`: Core Haptics transient events on iOS, the vibrator's composed `CLICK` on Android, each tap at its own time, strength and crispness. A pattern's taps no longer cross the bridge one by one, so they land evenly.

On semver from 1.0.0: installed apps carry it, so a new method bumps `minor` and a break bumps `major`.

2.0.0: `Haptics` is `Available` with `play`, or `Unavailable` with a `reason` (`AppLacksPlugin`, `IphoneBrowser`, `BrowserCannotVibrate`, `NothingToFeel`). `available` is gone.
