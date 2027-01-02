# @kestack/plugin-haptics

## 2.0.1

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** `Haptics` has one method, `play`, in place of `selection`, raw `vibrate` and the methods on `support`. `support` now only says whether a haptic can be felt, or why not. An app must be built again with this plugin to be felt.

  **Minor**

  - `play` takes one of five names: `light` for something secondary, `firm` for a button, and `success`, `warning` and `error` for how it went. It does nothing where nothing can be felt, so nothing has to be checked first.
  - `play` also takes a haptic of the app's own: a list of taps, each with its time, strength and crispness. An installed app plays a new one without being built again.
  - `Haptics.layer` plays what the components of `@kestack/web-platform` ask for, with nothing more to wire.
  - `Haptics.layerWith` takes `isOn`, which turns the whole app off, and an app's own haptic for any name.

  **Patch**

  - Each haptic is played natively in one call, from the plugin's own iOS and Android code instead of `@capacitor/haptics`, so its taps land evenly.
  - On iPhone a haptic starts its engine ahead of the first tap and away from the thread that draws, so a press is felt sooner and never holds the screen.

- Updated dependencies [[`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/web-platform@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/web-platform@0.0.8

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`268ef59`](https://github.com/pkishorez/monorepo/commit/268ef59c3fdaed1a40d73e8f39b05b226392c9ee) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: touch feedback as an Effect service. `Haptics.support` is `Feedback` in the iOS and Android apps, `VibrateOnly` in Android's browsers, or `Unavailable` with the reason.
- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/web-platform@0.0.7
