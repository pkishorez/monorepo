# @kestack/plugin-haptics

Touch feedback as an Effect service: five haptics by name, and any an app composes, played the same way by the iOS app, the Android app and Android browsers.

## Big picture

A button that taps back tells the person something happened without them
looking. This package is one Effect service, `Haptics`, with one method,
`play`. It takes a name:

| Haptic    | Taps          | For                                                                            |
| --------- | ------------- | ------------------------------------------------------------------------------ |
| `light`   | One           | Something secondary: a dismissal, a sidebar, a picked option, a step in a drag |
| `firm`    | One, stronger | Something primary: a button, also one that opens a menu or a drawer            |
| `success` | Two, rising   | It went well                                                                   |
| `warning` | Two, even     | It needs the person                                                            |
| `error`   | Three, dull   | It went wrong                                                                  |

or a list of taps, each with its time, strength and crispness.

**An app builds `Haptics` once, in its root Layer.** That one service plays
everything: what a component of `@kestack/web-platform` asks for, and what
the app asks for itself. The components do not know it. A `Button` only says
that it was tapped, and the Layer listens for as long as the app runs. So
there is one place to change how a name feels, and one to turn it all off.

Rules an app keeps:

- **Light is secondary, firm is primary.**
- **One touch, one haptic.** A button that opens a drawer is felt once. The
  components see to it; what an app plays itself is always played.
- **In a drag, play when something changes,** such as the square under the
  finger, never on every movement.
- **Nothing is weaker than 0.25.** A finger may miss it, so a weaker tap is
  raised to it.

The app hands a whole haptic to its native code in one call, so the
device times it, never the page: Core Haptics on iOS, the vibrator's own
taps on Android. An Android browser plays it as buzzes of set lengths. In
the iPhone's browsers and on every desktop `play` does nothing, and
`support` says why.

The native halves are this package's own, in `ios/` and `android/`;
`cap sync` builds them in. What each platform does is in
[docs/platforms.md](./docs/platforms.md). Why every plugin has this shape
is in [docs/plugins.md](../../../docs/plugins.md).

## Install

```sh
pnpm add @kestack/plugin-haptics @kestack/web-platform @capacitor/core effect
```

- `@capacitor/core`: reaches the native plugin in the apps. In an app built
  before this package was added, nothing is felt: `AppLacksPlugin`.
- `@kestack/web-platform`: says where the page runs, and what its components
  want felt.
- `effect`: the service and its method are Effect values.

## Exports

### `@kestack/plugin-haptics`

| Export              | What it does                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `Haptics`           | The service: `play(haptic)`, and `support`, `Available` or `Unavailable` with its `reason`. |
| `Haptics.layer`     | Provides the service, and plays what web-platform's components ask for.                     |
| `Haptics.layerWith` | The same, with `isOn`, asked before every haptic, and an app's own haptic for any name.     |
| `HAPTICS`           | The taps of the five names, such as to draw them.                                           |
| `WEAKEST`           | 0.25, the least strength that is played.                                                    |
| `HapticName`        | `light`, `firm`, `success`, `warning` or `error`.                                           |
| `Haptic`, `Tap`     | A list of taps, and one tap: `at` in milliseconds, `strength` and `crispness` from 0 to 1.  |

`HapticsService`, `HapticsSupport`, `HapticsReason` and `HapticsOptions` are
the types of these.

## Usage

### Add it to an app

```ts
import { Haptics } from '@kestack/plugin-haptics';
import { Effect, Layer } from 'effect';

const isOn = Effect.sync(() => localStorage.getItem('haptics') !== 'off');

const layer = Layer.mergeAll(Api.layer, Haptics.layerWith({ isOn }));
```

- Every Button, Switch, Menu and Toast is now felt.
- `isOn` turns off the whole app, its own `play` calls too. The app keeps the
  switch where it likes; a change counts from the next haptic.
- With no switch, use `Haptics.layer`.

### Say how one control feels

```tsx
<Button haptic="light">Not now</Button>
<Button haptic="none">Play it myself</Button>
```

### Play one yourself

```ts
const saved = Effect.gen(function* () {
  const haptics = yield* Haptics;
  yield* haptics.play('success');
});
```

- `play` is safe anywhere and never fails. Where nothing can be felt, or the
  person turned system haptics off, it does nothing.
- `support` is for telling the person: `AppLacksPlugin`, `IphoneBrowser`,
  `BrowserCannotVibrate`, or `NothingToFeel` on a computer.

### Compose one

```ts
import { Haptics, type Haptic } from '@kestack/plugin-haptics';

const snap: Haptic = [
  { at: 0, strength: 0.25, crispness: 1 },
  { at: 60, strength: 0.6, crispness: 0.9 },
];

yield * haptics.play(snap);

const layer = Haptics.layerWith({ firm: snap });
```

- `play` takes it for one moment of the app. `layerWith` makes it what a name
  means in the whole app, and `[]` makes that name silent.
- An installed app plays any haptic without being built again: the taps are in
  the website, and the native half only plays them.
- Try one with the phone in your hand first: Hybrid's
  [Haptics page](https://hybrid.kestack.dev/haptics) composes and plays them.
