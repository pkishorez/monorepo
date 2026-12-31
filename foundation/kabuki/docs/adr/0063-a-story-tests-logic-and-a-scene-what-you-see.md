# A Story tests logic, and a Scene what you see

**Status:** accepted for Stories; what it says of Scenes is replaced by [ADR 0065](./0065-one-flow-to-test-and-to-watch.md) and [ADR 0066](./0066-scenes-and-moves-are-gone.md)

Kabuki had one way to test an app: the Fake-World tree, then called Stories, played whole. It tested everything at once, so a broken Update showed up as a screen that never came, far from its cause, and no test could try the orders events might come in. Effect UI tests a component's logic with a `Story`: pure, strict, and able to `check` random Stories and `explore` every order. Kabuki takes that, and gives each kind of code one slot:

- **`Story` tests one Actor's logic**, as Effect UI's does: `Story.make`, `Story.start`, `Story.check` and `Story.explore`, from `@kestack/kabuki/fake`, in `actor-*/tests/logic.test.ts`. Its Updates run; its Workers and Commands never do, and the test reports for them.
- **The Fake-World tree is `Scene`.** What was called a Story is renamed, with its API: `Scene.for`, `Scene.play`, `Scene.list`, `world.scenes`, `scenes/index.ts`, `src/tests/scenes.test.ts`. An app Scene opens the whole app from the root's `scene.opens`.
- **An isolated Scene mounts one Actor alone**, from `scene.isolated` at the top of a Child's list: the root of a Runtime of its own, with the Input and Props given, its Capabilities from the world's Layer and its Emits recorded.
- **A Fake is proven by a contract test**, `services/<name>/tests/contract.test.ts`: checks written once against the `contract/`, run on the Fake, and on `real/` once it has somewhere to run.

How each is written is in [testing.md](../testing.md) and [scenes.md](../scenes.md). This replaces no earlier ADR: none recorded the old Stories.

## Why

- **One slot per kind of code.** Logic, what a person sees, a Fake, an RPC handler and the whole program each have one tool and one file name, so a test is never placed by taste, and a failure is close to its cause.
- **Effect UI's API for logic.** It is built, documented and strict: unacknowledged Emits and Commands fail, and a failing `check` or `explore` is written as Story steps to paste into a test. Copying its names keeps one way of testing logic across both libraries.
- **Kabuki's Fake World for everything above.** Effect UI's `Scene`, `Play` and `Case` each mount a component its own way. Kabuki already has a Fake World that a test, DevTools and an agent all play, so what you see is tested there, as Scenes, and nothing is written twice.

## Considered Options

- **Keep "Story" for the tree, and name the logic test something else**: rejected. Effect UI's `Story` is the logic test, and the same word meaning two things across the two would mislead everyone who knows one.
- **Effect UI's `Scene` and `Play` beside Kabuki's tree**: rejected. They would be a second way to mount and drive an Actor, beside the Fake World.
- **Exploring the whole Fake World**: not now. One Actor's logic is small enough to close; the whole app with its Fakes is not.

## Consequences

- An Actor with more than one State has a `tests/logic.test.ts`, and a Message field the code decides on carries `examples`, so `explore` can try it.
- A Story is only as true as what its Workers and Commands are said to report, and a Scene only as true as its Fakes: the contract tests are what keep both honest.
- "Story" in old code and docs, meaning a Scene, is renamed.
