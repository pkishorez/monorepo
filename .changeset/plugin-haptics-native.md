---
'@kestack/plugin-haptics': patch
---

Haptics plays each pattern natively in one call, from its own iOS and Android code instead of `@capacitor/haptics`: Core Haptics transient events on iOS, the vibrator's composed `CLICK` on Android, each tap at its own time, strength and crispness. A pattern's taps no longer cross the bridge one by one, so they land evenly.
