# Story

```
src/
  contract/   the native plugin's one call, play a list of taps
  service/    the Haptics service, and patterns.ts the table every platform plays
ios/          Core Haptics: the taps as transient events
android/      the vibrator: the taps as composed clicks
```

The service picks a player once, where the page runs: the native plugin in
the apps, the Vibration API in an Android browser, or nothing. `play` looks
the pattern up in the table and hands its whole list of taps to that
player, so the device times it. A new pattern is a row in the table, never
a new method.
