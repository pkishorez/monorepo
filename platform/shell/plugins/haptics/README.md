# @kestack/plugin-haptics

Touch feedback as an Effect service: taps, outcomes and ticks from the Taptic Engine on iOS and the vibrator on Android, a plain buzz in Android's browsers, and a reason everywhere else.

## Big picture

A button that taps back, or a picker that ticks as it turns, tells the
person something happened without them looking. This package is one Effect
service, `Haptics`, whose `support` says what feedback the device can give
and carries the methods that give it. The page asks once and plays what is
there; it never checks the platform itself.

`support` is one of three variants. `Feedback` is the device's own haptics
in the iOS and Android apps, `via` the `TapticEngine` or the `Vibrator`,
with `impact`, `notification` and `selection`. `VibrateOnly` is an
Android browser with the Vibration API: a plain buzz of a length, nothing
finer. `Unavailable` says why there is none:
`BrowserLacksVibration` (iOS browsers and every desktop browser),
`DesktopHasNoHaptics` (the desktop app) or `AppLacksPlugin` (an app built
without `@capacitor/haptics`). A tap that does not play is nothing a page
can act on, so no method fails.

The native version is Capacitor's own `@capacitor/haptics`, which the app
installs; the web version is ours. What each platform does, and its setup,
is in [docs/platforms.md](./docs/platforms.md).

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, [ADR 0020](../../../../docs/adr/0020-a-capability-says-what-it-can-do-here-as-its-own-tagged-union.md)
explains `support`, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-haptics @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: registers the plugin, native in the apps and web in a
  browser.
- `@capacitor/haptics` (optional): the native version for the iOS and
  Android apps. Without it the apps answer `Unavailable`, `AppLacksPlugin`.
- `@kestack/web-platform`: `plugin()` picks the version and `platform()`
  says where the page runs.
- `effect`: the service and its methods are Effect values.

## Exports

### `@kestack/plugin-haptics`

| Export          | What it does                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------- |
| `Haptics`       | The service: `support` says what feedback the device has and carries the methods to play it. |
| `Haptics.layer` | Provides the service over the Haptics plugin, native in the apps and web in a browser.       |

## Usage

### Play feedback for what just happened

The page reads `support` and plays the closest thing the device has: a
real haptic in the apps, a short buzz in an Android browser, nothing
elsewhere. Adapted from `apps/hybrid`'s Haptics page.

```ts
import { Haptics } from '@kestack/plugin-haptics';
import { Effect } from 'effect';

const saved = Effect.gen(function* () {
  const support = yield* (yield* Haptics).support;
  switch (support._tag) {
    case 'Feedback':
      return yield* support.notification('success');
    case 'VibrateOnly':
      return yield* support.vibrate(30);
    case 'Unavailable':
      return; // support.reason says why
  }
});

const ticked = Effect.gen(function* () {
  const support = yield* (yield* Haptics).support;
  if (support._tag === 'Feedback') yield* support.selection;
});

Effect.runFork(saved.pipe(Effect.provide(Haptics.layer)));
```

- `impact` takes `light`, `medium` or `heavy`; `notification` takes
  `success`, `warning` or `error`; `selection` is one tick.
- `support` is read where the page runs, so the same code plays a Taptic
  Engine pattern on iOS and a buzz in Chrome on Android.
- A refused call is dropped, not failed: the person may have turned haptics
  off, and the app cannot tell.
