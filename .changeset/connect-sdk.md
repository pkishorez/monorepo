---
'@kestack/connect-sdk': patch
---

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `cloud-ui/for-app-ui`. Todos is the first App. rpc-toolkit's WebSocket `route` and `client` take the key as an Effect too, read at each socket, so a key can change without a restart.

The Cloud UI shows Apps. An Apps tab lists every App Cloud offers, with a switch for each Computer and one for Computers added later; a change is kept by Cloud and each online Computer is told to check. An App opens on a chosen Computer in a sandboxed frame that may only run scripts, and talks to the page through `cloud-ui/for-app-ui`: `About`, its own server's address and key (never the Computer's), and haptics. Each Computer shows its Apps' status, and lets you delete what an App left behind. The SDK's `NEEDS` moves to `./contract` so a browser may read it, and `AppUi` takes the sockets to open its server with. Cloud's memory bucket gives its body as a `Response` stream, so it works in jsdom too.

Cloud's deploy publishes every App. The Alchemy Action `PublishApps` builds each `@kestack/connect-app-*`, skips a version already in R2, refuses one not higher than the latest or whose `needs` the latest Connect does not fit, and otherwise uploads `server.mjs`, `ui.mjs` and then `app.json`. A refusal publishes nothing. `dev:test` publishes through the same code. The catalog reads `app.json` with the shared manifest schema. The SDK's and Todos' READMEs say how an App is published.

An App's id and version can no longer name a folder outside it: every part refuses any id but lowercase letters, digits and dashes, and any version but numbers between dots. Versions sort with a missing number counted as 0. `Choose` carries the revision it was made from, and Cloud refuses one made from an older read. The Connect server waits in Asking until Cloud first answers, deleting nothing before.

An App server serves with the key of the first `Setup` it is sent, one per start, and rpc-toolkit's `route` takes its key as a string again. `WantedApps` gives each App's `needs` and where to get its `app.json` and `server.mjs`, each with its SHA-256, and the Connect server downloads both. The Cloud UI reads Computers, the Catalog and the User's choice from Cloud on one 5-second timer.

Ships its `src/` too, so every export it names is in the package.

An App server whose `Setup` fails before it gives a port now stops and tells Connect why, instead of waiting for ever.

`AppTitle` takes the place of `ComputersButton`: the App's large title over the Computers it shows, opening a drawer to pick one and to read about the App.
