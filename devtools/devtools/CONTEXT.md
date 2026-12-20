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

**Fake App**:
An app DevTools built in fake mode from its folder, and serves at
`/fakes/<id>/` until it is stopped. The folder is any one whose
`package.json` has a `build:fake` script. `FakeApps` holds those running. Rebuilding
one builds it again at the same address.
_Avoid_: fake (on its own), preview, dev server, project.

**Recent app**:
A Fake App that ran before and isn't running, by its folder and name, to start
again. The last eight are kept on this machine, across restarts.
_Avoid_: history, favourite.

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
