# One Flow, to test and to watch

**Status:** accepted

Replaces what [ADR 0063](./0063-a-story-tests-logic-and-a-scene-what-you-see.md) says of Scenes. What it says of Stories stands.

What a person does with an app was written twice. A Scene checked a place, at once, and could not say "Claude writes for ten seconds, and I leave after two". A Move showed what may happen from where the app is, with gaps, and checked nothing. Neither told a story from its beginning, nothing kept a step from being written where it can't happen, and time in a Fake was either none or a hold someone had to let go.

A **Flow** is one path of Steps from opening the app. It is a test when it is Instant, and something to watch at any other speed.

## Why

- **Each Step names the Place it starts and ends in**, so the compiler refuses one that can't follow. What no type can know, such as that a chat exists, is a fact a Step gives and another needs.
- **The Steps are written by us, and joined by whoever plays.** DevTools offers only those that may come next. No state is picked at random, so what is seen can happen.
- **A Flow always opens the app anew.** Playing on from any state would make each result depend on what came before it.
- **One clock for the whole world.** The app, its servers and the Fakes sleep on it, so an answer of ten seconds and a person leaving after two keep their order at every speed.

## Considered Options

- **Effect's `TestClock` for Instant**: rejected. It has no speed, so watching would need another clock, and the two could differ. `clock.ts` is one clock that follows real time at a speed, or stands still and is moved by hand.
- **Going ahead to the next timer whenever nothing runs**: rejected. An app that polls would never stop, and timeouts would win over work that is real, such as IndexedDB.
- **Faking what the app reads, below its screens**: rejected. What broke most was between a coding agent's own messages and the chat, so the agent is faked and all above it is real.
- **Writing every order of Steps as a tree**: rejected. A Path is a value, and a common beginning is shared by naming it.

## Consequences

- A Fake may take time. Before, it answered at once or held.
- A Fake that starts work outside the Effect that called it must carry the clock and the scheduler on.
- Code that reads `Date.now()` is not on the clock, and differs from it at any speed but 1.
- Scenes, Moves, `Step` and isolated Scenes stay until every app has moved over, and then go. Nothing new is written with them.
