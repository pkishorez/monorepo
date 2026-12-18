---
'@kestack/devtools': patch
---

DevTools is rebuilt from scratch: a server, its MCP, a browser app for projects and their worktrees, and the `devtools` command. Lotel, the Monoverse page and the Kabuki screen are gone.

**Breaking**

- The `devtools` command serves, and takes pictures of Stories. `list-traces`, `get-trace`, `skills` and the old `kabuki` commands are gone, with `--url` and `DEVTOOLS_URL`.
- Lotel is gone: the server takes no traces or logs at `/v1/traces` and `/v1/logs`, and `/rpc/lotel` no longer answers. `@kestack/effect-tracer` is no longer released.
- The Monoverse page is gone, with `/rpc/monoverse`. `monoverse lint` still checks a repository.
- The Kabuki page is gone, with `/kabuki`. Running Kabuki apps still connect, and an agent reads and drives them through the `kabuki_*` MCP tools.
- `--db` and `DEVTOOLS_DB` are gone: DevTools keeps no database.
- All RPC is at `/rpc`: shots are asked for there, not at `/rpc/kabuki/shots`.

**Minor**

- Home lists the recent projects and opens one by its folder, at its main worktree. The Sidebar switches worktrees, checks a branch out in a new worktree in `.claude/worktrees`, and removes one it made.
- Add the MCP server with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`. Its `kabuki_*` tools read and drive a running app, and `kabuki_shots` takes a picture of every Story.
- `devtools kabuki <url> --shots` saves a picture of every Story of an app, on a phone and a desktop.
- Running `devtools` again while it runs says so and stops.

**Patch**

- `--shots` takes every picture about twice as fast, and faster still while its tabs are open from the last run.
