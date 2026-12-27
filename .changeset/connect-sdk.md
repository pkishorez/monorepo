---
'@kestack/connect-sdk': patch
---

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

An App server serves with the key of the first `Setup` it is sent, one per start.

Ships its `src/` too, so every export it names is in the package.

An App server whose `Setup` fails before it gives a port now stops and tells Connect why, instead of waiting for ever.

`AppTitle` takes the place of `ComputersButton`: the App's large title over the Computers it shows, opening a drawer to pick one and to read about the App.

`AppTitle` says “Connecting…” only once Connect has taken half a second to answer, and an App is clear of the notch from its first draw.

A Dialog in an App uses all the room above the keyboard.
