# DevTools is a server, its MCP, a UI and a CLI

**Status:** accepted; its projects and worktrees replaced by
[ADR 0017](./0017-a-kabuki-core-runs-fake-apps.md). Replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

DevTools is rebuilt from scratch as four parts, each a folder of `src/`:

```text
server/      the one process on loopback
  rpc/         one RPC group at /rpc: contract/, and a handler per topic
  mcp/         the MCP server at /mcp, and a Toolkit per topic
  web/         the UI's files, and the guard on every request
  services/    what the server does, called the same way from RPC and MCP
ui/          the browser app: projects and their worktrees
cli/         `devtools`: start the server; `devtools kabuki`: take shots
```

Each of `rpc/`, `mcp/` and `web/` is a module: its `index.ts` gives one
layer, and `server.ts` only merges them.

- **The RPC contract lives in `rpc/contract`.** Its topics merge into one
  group, `DevtoolsRpc`, served at one path, so the UI and the CLI each
  need one client. The UI imports only that contract, never the server's
  code. An MCP Toolkit has no reader outside `mcp/`, so it sits beside its
  handlers.
- **MCP is part of the server.** It is served at `/mcp` on the same port.
  Its tools call the server's services directly, in the same process, not
  over HTTP.
- **An agent uses MCP; a person uses the UI, over RPC.** Taking shots is
  both: `kabuki_shots` for an agent, and `SaveShots` on `/rpc` for
  the UI and `devtools kabuki --shots`. Both run `services/shots`.
- **One server per port.** `devtools` asks the port first; when DevTools
  answers, it says so and stops.
- **The UI is about projects.** Home lists the recent projects and opens
  one by its folder, at its main worktree. The Sidebar switches to another
  worktree, or checks a branch out in a new one, in the project's
  `.claude/worktrees`. Only those may be removed, and git refuses one with
  anything uncommitted. A branch is never checked out in place: it would
  move the files under whoever works in that worktree.
- **Kabuki has no screen in DevTools.** Its Inspector stays in
  `@kestack/devtools-kabuki`, for the apps that draw it. DevTools mounts
  only its server half: running apps dial in at `/kabuki/connect`, and an
  agent reads and drives them with the `kabuki_*` MCP tools.

## Considered Options

- **A `contracts/` folder beside `rpc/` and `mcp/`**: rejected. Only the
  RPC contract has outside readers, so it belongs to `rpc/`; a Toolkit
  belongs with the tools that answer it.
- **One RPC path per topic**: rejected. Every client would need one per
  topic, for no gain.
- **MCP calling the server over its own port**: rejected. One process
  calling itself over HTTP only adds a way to fail; the line between them
  is the services' contracts either way.
- **New worktrees in `/tmp`**: rejected. A reboot empties it, and git keeps
  a worktree there that no longer exists.

## Consequences

- Replaces ADR 0013, and the part of 0015 that kept the Kabuki screen.
- The recent projects are kept in `~/.config/kestack-devtools/projects.json`.
- What a worktree shows is not decided yet; its page is empty.
