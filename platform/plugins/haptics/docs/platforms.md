# Platforms

What each pattern is on each platform. A pattern is a list of taps, each
with its start, its strength (intensity) and its crispness (sharpness),
from 0 to 1. `play` fails nowhere: a call the device refuses is dropped.

| Pattern   | Taps (ms: intensity, sharpness)         | Android browser (ms) |
| --------- | --------------------------------------- | -------------------- |
| `light`   | 0: 0.45, 0.7                            | 18                   |
| `medium`  | 0: 0.7, 0.6                             | 23                   |
| `heavy`   | 0: 1, 0.5                               | 30                   |
| `success` | 0: 0.55, 0.85 · 60: 1, 0.85             | 20, pause 40, 30     |
| `error`   | 0: 1, 0.3 · 55: 0.75, 0.3 · 110: 1, 0.3 | 30, 25, 25, 30, 30   |

The whole pattern goes to the native code in one call, so its timing is
the device's, never the page's: taps sent one by one from JavaScript
arrive unevenly.

## iOS app

- Core Haptics plays the taps as transient events at their times, with
  their intensity and sharpness. Apple's guidance: transient events for
  taps, and sharpness for how crisp or rounded each feels.
- Needs an iPhone 8 or later; an iPad has no Taptic Engine, so nothing
  plays. The person can turn system haptics off, and the app cannot tell.

## Android app

- Each tap is the vibrator's `CLICK` primitive at its strength, composed
  into one effect, as Android's guidance asks: crisp clicks rather than
  buzzes. Sharpness is not used.
- A phone without the primitive (before Android 11, or a basic motor)
  plays short pulses of set strength instead.
- The plugin declares the `VIBRATE` permission in its own manifest.

## Android browsers

- The service calls the Vibration API itself. A browser sets only how long
  each pulse lasts, never how strong, so a stronger tap is a longer one.

## Nothing to feel

The iPhone's browsers (Safari has no Vibration API), every desktop browser
and the desktop app: the service is `Unavailable`, with a `reason`.
