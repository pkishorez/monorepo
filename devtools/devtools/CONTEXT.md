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

**Project**:
A git repository, known by the folder of its main worktree. Opening any
folder inside one opens the Project.
_Avoid_: repo (in the UI), workspace.

**Worktree**:
One checkout of a Project, with its branch, or none when detached. DevTools
shows one Worktree at a time, and makes new ones in the Project's
`.claude/worktrees`; only those it may remove.
_Avoid_: checkout, branch (for the folder).

**Recent projects**:
The Projects opened in DevTools, newest first, kept on this machine.

**Kabuki Session**:
One running Kabuki app connected to a DevTools Server under a unique name,
kept in memory while its socket is open. An agent reaches it with the
`kabuki_*` MCP tools. Defined in the
[DevTools Kabuki context](../kabuki/CONTEXT.md).
_Avoid_: session (on its own), tab, connection.

**Shots**:
A picture of every Story of a Kabuki app, taken by the DevTools Server in
hidden browser tabs: `kabuki_shots` for an agent, `devtools kabuki --shots`
for a person.
_Avoid_: screenshots, snapshots.
