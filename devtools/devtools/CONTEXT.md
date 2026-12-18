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
pictures of a Kabuki app's Stories through it. It is the binary of the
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
`package.json` has a `build:fake` script. `FakeApps` holds those running, in
memory only.
_Avoid_: fake (on its own), preview, dev server, project.

**Kabuki Session**:
One running Kabuki app connected to a DevTools Server under a unique name,
kept in memory while its socket is open. An agent reaches it with the
`kabuki_*` MCP tools. Defined in the
[DevTools Kabuki context](../kabuki/CONTEXT.md).
_Avoid_: session (on its own), tab, connection.

**Shots**:
A picture of every Story of a Kabuki app, taken by the DevTools Server in
hidden browser tabs: `kabuki_take_shots` for an agent, of a Fake App, `devtools kabuki <url> --shots`
for a person.
_Avoid_: screenshots, snapshots.
