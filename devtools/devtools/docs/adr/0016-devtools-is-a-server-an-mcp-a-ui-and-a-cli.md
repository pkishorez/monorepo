# DevTools is a server, its MCP, a UI and a CLI

**Status:** accepted

DevTools is rebuilt from scratch as four parts, each a folder of `src/`:

```text
server/      the one process on loopback
  contracts/   all the server offers, by topic: RPC groups and MCP Toolkits
  rpc/         the handlers of each RPC group
  mcp/         the handlers of each MCP Toolkit
  services/    what the server does, called the same way from RPC and MCP
  http/        serving the UI, who may call, the /mcp endpoint
ui/          the browser app: projects and their worktrees
cli/         `devtools`: start the server, and take shots
```

- **Contracts live in the server.** `server/contracts/<topic>` says what
  the server offers; `rpc/<topic>` and `mcp/<topic>` answer it. The UI
  imports only contracts, never the server's code.
- **MCP is part of the server.** It is served at `/mcp` on the same port.
  Its tools call the server's services directly, in the same process, not
  over HTTP.
- **An agent uses MCP; a person uses the UI, over RPC.** Taking shots is
  both: `kabuki_shots` for an agent, and `SaveShots` on `/rpc/kabuki` for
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

- **Contracts at the top of `src/`**: rejected. Everything in them is what
  the server offers, so they belong to it; the UI reaching into
  `server/contracts` says exactly that.
- **MCP calling the server over its own port**: rejected. One process
  calling itself over HTTP only adds a way to fail; the line between them
  is the services' contracts either way.
- **New worktrees in `/tmp`**: rejected. A reboot empties it, and git keeps
  a worktree there that no longer exists.

## Consequences

- Replaces ADR 0013, and the part of 0015 that kept the Kabuki screen.
- The recent projects are kept in `~/.config/kestack-devtools/projects.json`.
- What a worktree shows is not decided yet; its page is empty.
