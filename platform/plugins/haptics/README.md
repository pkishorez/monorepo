# @kestack/plugin-haptics

Touch feedback as an Effect service: six named patterns, light to error, played the same way by the iOS app, the Android app and Android browsers.

## Big picture

A button that taps back tells the person something happened without them
looking. This package is one Effect service, `Haptics`, with one method:
`play` a pattern by name. Three are single taps (`light`, `medium`,
`heavy`) and three say how something went (`success`, `warning`, `error`).

Every platform plays the same table, in `src/service/patterns.ts`: the
iOS app through the Taptic Engine, the Android app through the same shapes
built from its vibrator, and an Android browser as buzzes of set lengths.
Where nothing can be felt, the iPhone's browsers and every desktop,
`available` is false and `play` does nothing, so a page never checks first.

The native version is Capacitor's own `@capacitor/haptics`, which the app
installs; in a browser the service calls the Vibration API itself. What each platform does is in
[docs/platforms.md](./docs/platforms.md). Why every plugin has this shape
is in [docs/plugins.md](../../../docs/plugins.md).

## Install

```sh
pnpm add @kestack/plugin-haptics @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps.
- `@capacitor/haptics` (optional): the native version for the iOS and
  Android apps. Without it `available` is false there.
- `@kestack/web-platform`: picks the version and says where the page runs.
- `effect`: the service and its method are Effect values.

## Exports

### `@kestack/plugin-haptics`

| Export          | What it does                                                                         |
| --------------- | ------------------------------------------------------------------------------------ |
| `Haptics`       | The service: `play(pattern)`, and `available`, whether it can be felt here.          |
| `Haptics.layer` | Provides the service: the native plugin in the apps, the Vibration API in a browser. |
| `PATTERNS`      | The six pattern names, lightest first.                                               |
| `Pattern`       | One of them, as a type.                                                              |

## Usage

### Play feedback for what just happened

```ts
import { Haptics } from '@kestack/plugin-haptics';
import { Effect } from 'effect';

const saved = Effect.gen(function* () {
  const haptics = yield* Haptics;
  yield* haptics.play('success');
});

Effect.runFork(saved.pipe(Effect.provide(Haptics.layer)));
```

- `play` never fails: a call the device refuses, as when the person has
  turned system haptics off, is dropped.
- Read `available` only to say something, such as "This device can't
  vibrate"; never to guard `play`.
