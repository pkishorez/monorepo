# Platforms

What each haptic is on each platform. A haptic is a list of taps, each
with its start, its strength and its crispness, from 0 to 1. `play` fails
nowhere: a call the device refuses is dropped.

| Haptic    | Taps (ms: strength, crispness)             | Android browser (ms) |
| --------- | ------------------------------------------ | -------------------- |
| `light`   | 0: 0.25, 0.7                               | 14                   |
| `firm`    | 0: 0.4, 0.7                                | 20                   |
| `success` | 0: 0.25, 0.7 · 90: 0.5, 0.7                | 14, pause 76, 24     |
| `warning` | 0: 0.4, 0.4 · 160: 0.4, 0.4                | 20, pause 140, 20    |
| `error`   | 0: 0.5, 0.2 · 80: 0.5, 0.2 · 160: 0.5, 0.2 | 24, 56, 24, 56, 24   |

Apple gives no number for the smallest tap a person can feel, so 0.25, the
least that is played, was chosen by hand on an iPhone.

The whole haptic goes to the native code in one call, so its timing is
the device's, never the page's: taps sent one by one from JavaScript
arrive unevenly. The native call names strength `intensity` and crispness
`sharpness`, as Core Haptics does, so apps already installed keep working.

## iOS app

- Core Haptics plays the taps as transient events at their times, with
  their strength and crispness.
- Needs an iPhone 8 or later; an iPad has no Taptic Engine, so nothing
  plays. The person can turn system haptics off, and the app cannot tell.

## Android app

- Each tap is one of the vibrator's own: its soft `TICK` below a strength of
  0.35, its `CLICK` from there up, composed into one effect. A tick is played
  at twice the tap's strength, as it is much weaker than a click. Crispness is
  not used: Android has no such setting.
- A phone without them (before Android 11, or a basic motor) plays short
  pulses of set strength instead.
- The plugin declares the `VIBRATE` permission in its own manifest.
- None of this has been felt on a real Android phone yet. The numbers are
  a first guess.

## Android browsers

- The service calls the Vibration API itself. A browser sets only how long
  each pulse lasts, never how strong, so a stronger tap is a longer one.

## Nothing to feel

The iPhone's browsers (Safari has no Vibration API), every desktop browser
and the desktop app: `support` is `Unavailable`, with a `reason`, and `play`
does nothing.
