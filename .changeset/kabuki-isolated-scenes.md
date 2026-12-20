---
'@kestack/kabuki': patch
'@kestack/devtools-kabuki': patch
---

A Scene can mount one Actor alone, and act on and check the screen. Breaking.

- `scene.isolated(name, { input, props, steps, expect, see, emitted, next })` mounts a non-root Actor alone, the root of a Runtime of its own on the Fake World, with the Input and Props given and its Emits recorded. It goes at the top of a Child's own list: inside the app `scene.child` skips it, and the world keeps every one it reaches. Its id is `<Actor>:<slug>/…`. Making the world fails, naming the Scene, when one is in the root's list or below the top of a Child's list. Playing one whose tree needs a Capability the world does not give fails, naming it.
- New steps: `scene.props(props)` hands the Actor mounted alone new Props; `scene.click(locator)` and `scene.type(locator, text)` act on the screen. New checks beside `expect`: `see`, a list of Locators and their checks, and `emitted`, the Emits the Actor mounted alone must have made, in order.
- `Locator` is exported from `@kestack/kabuki/fake`: `Locator.role(role, { name })`, `Locator.label(text)`, `Locator.text(text)`, with `.disabled()`, `.absent()`, `.hasText(text)` and `.hasValue(value)`.
- `Scene.list(world)` and `Scene.details(world)` take the world in place of its openings: pass `world`, not `world.scenes`. Each entry, and each Report and `ReportScene`, has a `kind`, `app` or `isolated`.
- A Stage has an optional `screen`, and `open` takes an Actor to open alone. `Scene.headless` takes `screen: { element, draw }` to draw on a DOM, such as jsdom; without one, view steps and `see` fail with "needs a screen: play it in the browser". `Scene.stage` uses the page's `document`.
- `Runtime.make` and `Runtime.scoped` take `emitted`, told each thing the root Emits.
