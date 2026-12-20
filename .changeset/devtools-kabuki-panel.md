---
'@kestack/devtools-kabuki': patch
---

The drawer is now the Panel, with three tabs: Scenes, World and Inside, and Remote over the app in its page.

- Scenes: each opening is a card with the Scenes that follow it; a row plays its Scene. One line says where the app is, "At" a Scene or "Moved on from" it once anything else changed the app or its world, and Start over plays that Scene again.
- World: each Fake is a card with its state as `key: value` lines and its controls, drawn from what each takes: a button, `true` and `false`, one button per option, or Send… with a Dialog.
- Inside (was the Outline): each row has its State, a target that draws the box, and `n/m`, which opens the Actor's actions in two groups, Now and Not now, each Not now saying which State takes it.
- Isolated Scenes are left out in a page: `scenes()` lists none, `play` refuses one with `SceneRefused`, and the Panel has no **Actors** section. They play only headless, in a test. `kabuki_scenes` lists Scenes as one tree.
- Scenes shows when the app has Scenes, and World when its Fakes run; each on its own.
- `Devtools`' Input `tab` is now `scenes`, `world`, `inside` or `remote`. A kept `outline` tab falls back to the first tab.
- `askingFor(page, name, { embedded: true })` adds `kabuki-embedded=1`; there `KabukiDevtools` draws no Panel, and `connect` still dials DevTools.
- `actions` gives each Message the `states` that take it, when not every State does.
