---
'@kestack/plugin-haptics': patch
---

**Breaking**

- **Breaking:** `Haptics` has one method, `play`, in place of `selection`, raw `vibrate` and the methods on `support`. `support` now only says whether a haptic can be felt, or why not. An app must be built again with this plugin to be felt.

**Minor**

- `play` takes one of five names: `light` for something secondary, `firm` for a button, and `success`, `warning` and `error` for how it went. It does nothing where nothing can be felt, so nothing has to be checked first.
- `play` also takes a haptic of the app's own: a list of taps, each with its time, strength and crispness. An installed app plays a new one without being built again.
- `Haptics.layer` plays what the components of `@kestack/web-platform` ask for, with nothing more to wire.
- `Haptics.layerWith` takes `isOn`, which turns the whole app off, and an app's own haptic for any name.

**Patch**

- Each haptic is played natively in one call, from the plugin's own iOS and Android code instead of `@capacitor/haptics`, so its taps land evenly.
- On iPhone a haptic starts its engine ahead of the first tap and away from the thread that draws, so a press is felt sooner and never holds the screen.
