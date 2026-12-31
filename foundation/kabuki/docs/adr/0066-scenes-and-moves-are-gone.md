# Scenes and Moves are gone

**Status:** accepted

Ends what [ADR 0065](./0065-one-flow-to-test-and-to-watch.md) kept for a while, and replaces what [ADR 0063](./0063-a-story-tests-logic-and-a-scene-what-you-see.md) says of Scenes.

Every app has moved to Flows: Connect, Cloud, Library, Todos, the Assistant, DevTools and its panel. So Scenes, isolated Scenes, Moves and `Step` are removed, and with them what only they used: `FakeWorld.Playing`, `fake.now` and opening one Actor alone with `reopen({ alone })`.

## Why

- **One thing to learn.** A test, something to watch and something an agent walks through are one Flow. A person had to know which of three to write, and wrote the same step in each.
- **An Actor alone has no user.** What only its logic can reach is a Story's. What a person sees is seen in the app.

## Consequences

- An app has two kinds of test on its Actors: Stories for logic, Flows for what a person does. Scenarios play the real apps together.
- Flows are played in a real browser only. There is no headless Stage: jsdom draws no layout, so it can't tell that a button is covered.
- Flows are grouped by where the app is, with what goes wrong last inside each. A tree of Scenes had grown to 144 for DevTools, most of them passing through the same screens; 27 Flows see the same things.
