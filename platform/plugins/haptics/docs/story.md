# Story

```
web-platform   a Button is tapped ─► feedback('press') ─► onHaptic('firm')
                                                              │
plugin         the Haptics layer ─────────────────────────────┘
               is it on? ─► which taps is firm? ─► the player for this device

src/contract/   the native plugin's one call, play a list of taps
src/service/    the Haptics service; haptics.ts the taps of each name
ios/            Core Haptics: the taps as transient events
android/        the vibrator: the taps as ticks and clicks
```

React and Effect meet in one place. web-platform keeps a plain list of
listeners, with no Effect in it, and says a haptic's name to them. The Layer
adds itself to that list when the app builds it, and leaves with the app.

The Layer picks a player once, where the page runs: the native plugin in the
apps, the Vibration API in an Android browser, or none. A new haptic is a new
list of taps, never a new method.
