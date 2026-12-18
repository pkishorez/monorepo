---
'@kestack/devtools': patch
---

DevTools is now Kabuki only, until a new portal replaces it: the Inspector for running Kabuki apps, its MCP tools, and pictures of every Story. Lotel and the Monoverse page are gone.

**Breaking**

- The `devtools` command serves, and takes pictures of Stories. `list-traces`, `get-trace`, `skills` and the old `kabuki` commands are gone, with `--url` and `DEVTOOLS_URL`. Read the same things through the MCP tools at `/mcp`.
- Lotel is gone: the server takes no traces or logs at `/v1/traces` and `/v1/logs`, and `/rpc/lotel` no longer answers. `@kestack/effect-tracer` is no longer released.
- The Monoverse page is gone, with `/rpc/monoverse`. `monoverse lint` still checks a repository.
- `--db` and `DEVTOOLS_DB` are gone: DevTools keeps no database.
- `/` opens `/kabuki`. `/rpc` and `/story-evidence` no longer answer.

**Minor**

- Add the MCP server with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`. Its `kabuki_*` tools read and drive a running app.
- Kabuki shows the Inspector for any connected app: its Instances, its Timeline, its Fakes and its Stories.
- `devtools kabuki <url> --shots` saves a picture of every Story of an app, on a phone and a desktop.

**Patch**

- DevTools is drawn with the Web Platform's new UI and works on a phone.
- `--shots` takes every picture about twice as fast, and faster still while its tabs are open from the last run.
