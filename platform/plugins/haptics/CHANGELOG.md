# @kestack/plugin-haptics

## 2.0.1

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Haptics is one call: `play` a pattern by name, `light`, `medium` and `heavy` taps or `success` and `error` outcomes, each a run of taps 70ms apart from one table every platform follows. `available` says whether anything can be felt; `support`, `selection` and raw `vibrate` are gone.

  Haptics plays each pattern natively in one call, from its own iOS and Android code instead of `@capacitor/haptics`: Core Haptics transient events on iOS, the vibrator's composed `CLICK` on Android, each tap at its own time, strength and crispness. A pattern's taps no longer cross the bridge one by one, so they land evenly.

  On semver from 1.0.0: installed apps carry it, so a new method bumps `minor` and a break bumps `major`.

  2.0.0: `Haptics` is `Available` with `play`, or `Unavailable` with a `reason` (`AppLacksPlugin`, `IphoneBrowser`, `BrowserCannotVibrate`, `NothingToFeel`). `available` is gone.

- Updated dependencies [[`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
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
