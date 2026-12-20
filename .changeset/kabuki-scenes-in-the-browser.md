---
'@kestack/kabuki': patch
'@kestack/devtools-kabuki': patch
'@kestack/devtools': patch
---

Isolated Scenes play in the browser, and DevTools shows how each Scene went.

- `Scene.for(Actor, { view })` takes the Actor's View, for a browser to draw it alone. `Scene.stage` plays an isolated Scene by opening its Actor alone in place of the app's root, drawn with that View; without one it fails with "give Scene.for(Account, { view }) to draw it alone". Headless is unchanged.
- `AppRuntime.reopen({ alone: { actor, view, input, props, emitted } })` makes and draws a Runtime of that Actor in place of the app's root, its Attachments still attached; a reopen without `alone` draws the app again. `before` now runs on the services the reopen built. `Drawing` has an optional `view`, and each renderer draws its root with it when given.
- DevTools' Scenes drawer groups the Scenes under **App** and **Actors**, each Actor's isolated Scenes under its name, and marks a played row ✓ or ✗, with the reason under a ✗.
- `kabuki_scenes` lists each Scene under its kind, `app` or `isolated`; `kabuki_play` plays both.
- A Fake App's screens list each Actor's isolated Scenes under **Actors**, after the app's.
