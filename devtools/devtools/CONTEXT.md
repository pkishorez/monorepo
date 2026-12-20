# DevTools — Context

DevTools is the local developer experience for the code in a project: a
server on this machine, its MCP, a browser app and the `devtools` command.

## Language

**DevTools**:
The umbrella through which developers and their agents work on a project
locally.
_Avoid_: Tool suite, admin panel, portal.

**devtools**:
The command-line program that starts the DevTools Server, and takes
pictures of a Kabuki app's Scenes through it. It is the binary of the
`@kestack/devtools` package.
_Avoid_: DevTools CLI.

**DevTools Server**:
One running DevTools instance on loopback, `127.0.0.1:14400` by default.
It serves the app, its RPC, the Kabuki Sessions and MCP. One runs per port.
_Avoid_: Dev server, daemon.

**DevTools URL**:
The canonical `127.0.0.1` address through which a developer, an agent or a
running app reaches one DevTools Server.

**Contract**:
What the DevTools Server answers over RPC, in `server/rpc/contract`: one
group, `DevtoolsRpc`, merged from a group per topic. The UI and the CLI
meet the server only here.
_Avoid_: API, interface.

**Project**:
A git repository DevTools keeps, by the folder of its main checkout, until it is
Removed: added on Home from that top folder. Its name is the root
`package.json`'s, else the folder's. Removing one forgets only the Project; its
Fake Apps stay.
_Avoid_: repo (on its own), workspace, folder.

**Worktree**:
One checkout of a Project: the main checkout, or a linked worktree wherever it
is on disk, with its branch. Fake Apps are added from one, and listed under it.
_Avoid_: branch, checkout.

**Fake App**:
An app DevTools keeps, one for each folder, until it is Removed: built in fake
mode from that folder, and served at `/fakes/<id>/`. The folder is a package of a
Project's worktree whose `package.json` has a `build:fake` script; the same app
in two worktrees is two Fake Apps. Its id is kept with its folder and never
changes. Its build is kept across restarts; rebuilding one builds it again at
the same address.
_Avoid_: fake (on its own), preview, dev server, project, recent app, running app.

**Where**:
Where a Fake App's folder is: in git, its repository and the folder of its main
checkout, its worktree when not the main one, its branch and the path inside;
else the folder. A folder that is gone is **Folder not found**.
_Avoid_: location, origin.

**Remove**:
Forgetting a Fake App and deleting its build, or forgetting a Project. It
replaces stopping an app: nothing stops a Fake App but Remove.
_Avoid_: stop, forget, delete.

**Kabuki Session**:
One running Kabuki app connected to a DevTools Server under a unique name,
kept in memory while its socket is open and listed as left for a minute after. An agent reaches it with the
`kabuki_*` MCP tools. Defined in the
[DevTools Kabuki context](../kabuki/CONTEXT.md).
_Avoid_: session (on its own), tab, connection.

**Open tab**:
A Kabuki Session as the browser app lists it, under its app's name, with a page
to see and control it from, `/tabs/<name>`: in the Sidebar, and under **Open
now** on Fake Apps. One that stops answering stays listed, dimmed, for a minute.
A Fake App's page shows the app in a frame, as an open tab named for its id.
_Avoid_: remote, device, client.

**Panel**:
The Kabuki Panel of [@kestack/devtools-kabuki](../kabuki/CONTEXT.md), placed in
a page here: beside the app on a Fake App's page, and alone on an open tab's.
_Avoid_: drawer, inspector.

**Shots**:
A picture of every Scene of a Kabuki app, taken by the DevTools Server in
hidden browser tabs: `kabuki_take_shots` for an agent, of a Fake App, `devtools kabuki <url> --shots`
for a person. Each saves them in a folder; the server keeps none.
_Avoid_: snapshots.
