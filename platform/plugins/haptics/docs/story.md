# Story

```
src/
  contract/   the one call of Capacitor's Haptics plugin it uses, impact
  service/    the Haptics service, and patterns.ts the table every platform plays
```

The service picks a player once, where the page runs: the native plugin in
the apps, the Vibration API in an Android browser, or nothing. `play` looks
the pattern up in the table, a run of taps, and hands it to that player. A new pattern is a
row in the table, never a new method.
