# @kestack/plugin-haptics

Touch feedback as an Effect service: eight named patterns, soft to error, played the same way by the iOS app, the Android app and Android browsers.

## Big picture

A button that taps back tells the person something happened without them
looking. This package is one Effect service, `Haptics`, with one method:
`play` a pattern by name. Five are single taps (`soft`, `tick`,
`light`, `medium`, `heavy`) and three say how something went: `success`, a soft
crisp tap then a full one, `attention`, two even taps apart enough to
count, and `error`, three dull strong taps. The taps of `success` and
`error` are under 70ms apart, close enough to feel as one.

Every platform plays the same table, in `src/service/patterns.ts`: each
pattern is a list of taps, each with its time, strength and crispness.
The app hands a whole pattern to its native code in one call, so the
device times it, never the page: Core Haptics on iOS, the vibrator's
crisp click on Android. An Android browser plays it as buzzes of set
lengths.
Where nothing can be felt, the iPhone's browsers and every desktop,
the service is `Unavailable` with a `reason`, and has no `play` to call.

The native halves are this package's own, in `ios/` and `android/`;
`cap sync` builds them in. In a browser the service calls the Vibration
API itself. What each platform does is in
[docs/platforms.md](./docs/platforms.md). Why every plugin has this shape
is in [docs/plugins.md](../../../docs/plugins.md).

## Install

```sh
pnpm add @kestack/plugin-haptics @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps. An app built
  before this package was added answers `Unavailable`, `AppLacksPlugin`.
- `@kestack/web-platform`: picks the version and says where the page runs.
- `effect`: the service and its method are Effect values.

## Exports

### `@kestack/plugin-haptics`

| Export            | What it does                                                                         |
| ----------------- | ------------------------------------------------------------------------------------ |
| `Haptics`         | The service: `Available` with `play(pattern)`, or `Unavailable` with its `reason`.   |
| `Haptics.layer`   | Provides the service: the native plugin in the apps, the Vibration API in a browser. |
| `PATTERNS`        | The eight pattern names, lightest first.                                             |
| `Pattern`         | One of them, as a type.                                                              |
| `moments`         | Every moment `@kestack/web-platform` says, such as `press` or `done`, as a Stream.   |
| `MOMENT_PATTERNS` | The pattern each of those moments feels like.                                        |

## Usage

### Play feedback for what just happened

```ts
import { Haptics } from '@kestack/plugin-haptics';
import { Effect } from 'effect';

const saved = Effect.gen(function* () {
  const haptics = yield* Haptics;
  if (haptics._tag === 'Available') yield* haptics.play('success');
});

Effect.runFork(saved.pipe(Effect.provide(Haptics.layer)));
```

- `play` never fails: a call the device refuses, as when the person has
  turned system haptics off, is dropped.
- `reason` says why nothing can be felt: `AppLacksPlugin` (an app built
  before this plugin), `IphoneBrowser`, `BrowserCannotVibrate`, or
  `NothingToFeel` on a computer. The page turns it into its own words.

### Feel every press, swipe and answer

web-platform's components say each moment as it comes. Listen once, near the
app's root:

```ts
import { Haptics, MOMENT_PATTERNS, moments } from '@kestack/plugin-haptics';
import { Effect, Stream } from 'effect';

const feel = Effect.flatMap(Haptics, (haptics) =>
  haptics._tag === 'Available'
    ? Stream.runForEach(moments, (moment) =>
        haptics.play(MOMENT_PATTERNS[moment]),
      )
    : Effect.void,
);
```
