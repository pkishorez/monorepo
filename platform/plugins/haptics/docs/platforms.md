# Platforms

What each pattern is on each platform. Every pattern is a run of taps,
70ms from the start of one to the start of the next. `play` fails nowhere:
a call the device refuses is dropped.

| Pattern   | Taps                | Android browser (ms) |
| --------- | ------------------- | -------------------- |
| `light`   | light               | 10                   |
| `medium`  | medium              | 20                   |
| `heavy`   | heavy               | 40                   |
| `success` | light, medium       | 10, pause 60, 20     |
| `error`   | heavy, heavy, heavy | 40, 30, 40, 30, 40   |

## iOS app

- `@capacitor/haptics`, built in by `cap sync`, plays each tap through the
  Taptic Engine's `UIImpactFeedbackGenerator`. The system's own success and
  error patterns are not used: their gap is fixed and slower.
- The person can turn system haptics off, and the app cannot tell. iPads
  have no Taptic Engine, so nothing plays there.

## Android app

- `@capacitor/haptics` plays each tap as a short pulse of set length and
  strength. How strong it feels depends on the phone's motor.
- The plugin declares the `VIBRATE` permission in its own manifest.

## Android browsers

- The service calls the Vibration API itself. A browser sets only how long
  each pulse lasts, never how strong, so a stronger tap is a longer one.

## Nothing to feel

The iPhone's browsers (Safari has no Vibration API), every desktop browser
and the desktop app: `available` is false and `play` does nothing.
