---
'@kestack/plugin-haptics': patch
---

**Breaking**

- **Breaking:** `Haptics` is `Available` with one call, `play`, or `Unavailable` with a `reason`. `support`, `selection` and raw `vibrate` are gone. An app must be built again with this plugin to be felt.

**Minor**

- `play` takes a pattern by name: `soft`, `tick`, `light`, `medium` and `heavy` taps, or `success`, `attention` and `error` outcomes, the same on every platform.
- `moments` is every moment `@kestack/web-platform` says, as a Stream, and `MOMENT_PATTERNS` the pattern each one feels like, so an app is felt with one listener.

**Patch**

- Each pattern is played natively in one call, from the plugin's own iOS and Android code instead of `@capacitor/haptics`, so its taps land evenly.
