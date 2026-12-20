# Platforms

What each pattern is on each platform. `play` fails nowhere: a call the
device refuses is dropped.

| Pattern   | iOS app              | Android app                | Android browser (ms) |
| --------- | -------------------- | -------------------------- | -------------------- |
| `light`   | Light impact         | One short soft pulse       | 10                   |
| `medium`  | Medium impact        | One firmer pulse           | 20                   |
| `heavy`   | Heavy impact         | One long strong pulse      | 40                   |
| `success` | Success notification | Two pulses, soft then firm | 15, pause 60, 25     |
| `warning` | Warning notification | Two firm pulses, spaced    | 30, pause 120, 30    |
| `error`   | Error notification   | Pulses, quick and strong   | 40, 60, 40, 60, 40   |

## iOS app

- `@capacitor/haptics`, built in by `cap sync`, plays through the Taptic
  Engine: `UIImpactFeedbackGenerator` for the taps and
  `UINotificationFeedbackGenerator` for the outcomes.
- The person can turn system haptics off, and the app cannot tell. iPads
  have no Taptic Engine, so nothing plays there.

## Android app

- `@capacitor/haptics` builds each pattern from the vibrator, with set
  lengths and strengths, so its shape matches iOS's. How strong it feels
  depends on the phone's motor.
- The plugin declares the `VIBRATE` permission in its own manifest.

## Android browsers

- The service calls the Vibration API itself. A browser sets only how long each pulse
  lasts, never how strong, so a stronger pulse is a longer one.

## Nothing to feel

The iPhone's browsers (Safari has no Vibration API), every desktop browser
and the desktop app: `available` is false and `play` does nothing.
