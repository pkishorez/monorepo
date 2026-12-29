---
'@kestack/connect-contracts': patch
---

Each part of Connect remembers the revisions it was built with, asks the parts above it for theirs, and says which one must be updated when they no longer fit.

**Minor**

- `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
- A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
- Connect makes the computer reachable through a free Cloudflare tunnel, and tells Cloud which one it is, and whether it is Online, with its address and key, or Offline, with why.
- Cloud keeps one record for each computer, written by the Launcher and by Connect.
- A User may stop a computer and start it again from Connect. It stays signed in.
- The Launcher may ask Cloud for `Computer.CheckIn`, Connect may ask Cloud for its own `Computer.CheckIn`, and Connect may ask the Launcher for `Setup.Get` and `Cloud.Check`.

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

An App server serves with the key of the first `Setup` it is sent, one per start.

Each contract has a revision, 1, 2, 3, in place of a major and a minor, and a break is refused. An old call moves to `deprecated.ts`, where it answers whoever was built with it for ever. `revisions.json` holds each revision's calls and what changed. Revisions are counted from the `connect-prod` Git tag, which is what production answers.

The Connect server may tell the Launcher where an AI finds the Apps' tools, with `Tools.Offer`.

What an App's UI may ask Connect is grouped by category: `Computers.Watch`, `Screen.Watch`, `Screen.HoldUntilBack`, `Files.Watch`, `Files.Keep`, `Files.Forget`, `Files.Open` and `Haptics.Play`. `Watch` streams what is true now, `Hold…` lasts while it is open, and any other verb answers once, with an object that can gain fields.

**Breaking:** every call between two parts of Connect but `About` is now named `Category.Verb`, so an account on an older Connect cannot open it until its release is updated once with `Release.Update`, and each of its Computers must then run `npx @kestack/connect` again. `Get` reads once, what every call answers is an object, an App's id is always `appId`, and `serverSha256` says which server file something is. `Apps.Start` and `Apps.Stop` replace `SetApp`, and `Accounts.Add`, `Accounts.SwitchTo`, `Accounts.SignOut` and `Accounts.SignOutAll` replace `ChangeAccounts`.

An App may ask Connect whether it is up to date and when it was released, with `Release.Watch`, have it look again with `Release.Check`, and start an update with `Release.Update`, which moves that App alone. The Connect UI may update one App with `Apps.Update`; its `Release.Update` moves Connect alone.

Local Apps: an App of your own, in a folder on one of your Computers. **Add**, then **From a folder**, builds it there and runs it beside the others, with an id, data, a tab and tools of its own. **Reload** builds it again and restarts it, in the App and in its tile, while the last good build keeps running, also when a build fails. It shows what went wrong, how long each build and restart took, and how large it is.

New calls: `LocalApps.Add` on Cloud; `LocalApps.Reload`, `LocalApps.Stop` and `Folders.Get` on the Connect server; `Release.StopBuild` for an App, whose `Release.Watch` gains `local`. An App's `package.json` may say how it is built, in `connect.local`.

**Breaking:** `Apps.DeleteData` of the Connect server is now `AppData.Delete`. Each contract with three Things or more has one file for each.

New calls of the Connect server: `Agents.Watch`, `.Add`, `.Change`, `.Check`, `.Remove` and `.Restore`. **Breaking:** `Folders.Get` takes `lookingFor`, and a folder may be the home of an agent.

New calls: `Chats.Watch`, `.Messages`, `.Start`, `.Send`, `.Stop`, `.Answer`, `.Rename`, `.Remove` and `.Restore` of the Connect server, and `Computers.MakePrimary` of Cloud, whose Computers may say `isPrimary`.

New calls: `Chats.Use` and `Chats.Decide` of the Connect server, whose chats say which Apps they do `without` and what they ask. Cloud answers the Connect server's `Computer.CheckIn` with all the User's Computers. `mcp`'s **`offerTools`** reads its tools each time it is asked; `hasKey`, `sayWhenToolsChange` and the helpers for `onComputer` are new.

New calls: `Schedules.Watch`, `.Change`, `.Remove` and `.Restore`, and `Memories.Watch`, `.Add`, `.Change`, `.Forget` and `.Restore` of the Connect server. A chat may ask to schedule something, and `Chats.Decide` may answer it with another time.

New calls: `Things.Watch` and `Things.Leave` of the Connect UI, for the thing opened from a chat. `cards` is what an App's `show_` tool answers.
