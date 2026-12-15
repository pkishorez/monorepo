---
'@kestack/devtools': patch
---

DevTools is now one app of three Tools: Lotel for traces and logs, Monoverse for a repository's folders, and Kabuki for running Kabuki apps. An agent reaches all three over MCP.

**Breaking**

- The `devtools` command serves, and takes pictures of Stories. `list-traces`, `get-trace`, `skills` and the old `kabuki` commands are gone, with `--url` and `DEVTOOLS_URL`. Read the same things through the MCP tools at `/mcp`.
- Each Tool answers RPC at its own path, `/rpc/lotel` and `/rpc/monoverse`. `/rpc` and `/story-evidence` no longer answer.
- Monoverse reads `areas` from a package's `monoverse.json`. `laymos.config.json` is no longer read, and Laymos's Stories are gone.
- Lotel filters saved before are lost once, and `?trace=` no longer opens a Trace.

**Minor**

- Add the MCP server with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`. Its `lotel_*` tools read traces and logs, and its `kabuki_*` tools read and drive a running app.
- Kabuki shows the Inspector for any connected app: its Instances, its Timeline, its Fakes and its Stories.
- Monoverse shows a repository as one folder tree, on any branch, with the problems `monoverse lint` finds marked on it. Compare with another branch, and read each change as a diff.
- `devtools kabuki <url> --shots` saves a picture of every Story of an app, on a phone and a desktop.

**Patch**

- DevTools is drawn with the Web Platform's new UI, works on a phone, and stays quick on a package with hundreds of files.
