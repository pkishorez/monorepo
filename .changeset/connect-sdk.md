---
'@kestack/connect-sdk': patch
---

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

An App server serves with the key of the first `Setup` it is sent, one per start.

Ships its `src/` too, so every export it names is in the package.

`connect-app build` works in an App outside this monorepo, and a build that fails leaves the last one as it was.

An App server whose `Setup` fails before it gives a port now stops and tells Connect why, instead of waiting for ever.

`AppTitle` takes the place of `ComputersButton`: the App's large title over the Computers it shows, opening a drawer to pick one and to read about the App.

`AppTitle` says “Connecting…” only once Connect has taken half a second to answer, and an App is clear of the notch from its first draw.

A Dialog in an App uses all the room above the keyboard.

**Breaking:** an App's contract is made of `collection`, `single` and `mutation`, in place of RPC calls. Each is written once and becomes both what the App's UI asks and, when it has an `mcp` description, a tool for an AI. `appHandlersLayer` answers it, and `appReplica` makes it work in the UI: kept on the device, followed as it changes, and changed at once. `appServer` and `liveChanges` are gone.

`openAppServer`, from `@kestack/connect-sdk/fake`, runs one App's real server in a test, to ask it as its UI and as an AI. `onComputer` keeps a replica of your own for each Computer.

A list no longer misses a change saved in the instant an App opens it.

**Breaking:** `FullScreen` is now `Screen`, with the same `untilBack`, and a `KeptFile` no longer has a `title`.

**Breaking:** `AppTitle` needs `release`, `onCheck` and `onUpdate`: About says whether the App is up to date and when it was released, with **Check for updates** or **Update**, and an update is said under the title too. The new Service `Updates` gives all three.

`AppTitle` has no dot when all is well, and an amber one while an update waits.

An App can be used from its own folder: in Connect, **Add** and then **From a folder** builds it on your Computer and runs it, with nothing published. `AppTitle` then shows its builds and **Reload** in place of updates, and takes `onStop`, to stop a build; `Updates.stop` does it. `connect.local` in its `package.json` says how to build one that is built another way.

A `single` or a `mutation` with no input no longer stops the App from starting when an AI may use it.

A `collection` takes a `card`: the title, line and picture of one row, which the Assistant shows in a chat. An AI gets a `show_` tool for it. The new Service `Things` says which one the User pressed, and `Things.leave` goes back to the chat; `howIsThing` and `thingLine` say when it is gone or away. `fakeConnect` has `OpenThing`.
