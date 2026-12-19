---
'@kestack/devtools': patch
---

DevTools is rebuilt from scratch: a server, its MCP, a browser app that runs any app in fake mode, and the `devtools` command. Lotel, the Monoverse page and the Kabuki screen are gone.

**Breaking**

- The `devtools` command serves, and takes pictures of Stories. `list-traces`, `get-trace`, `skills` and the old `kabuki` commands are gone, with `--url` and `DEVTOOLS_URL`.
- Lotel is gone: the server takes no traces or logs at `/v1/traces` and `/v1/logs`, and `/rpc/lotel` no longer answers. `@kestack/effect-tracer` is no longer released.
- The Monoverse page is gone, with `/rpc/monoverse`. `monoverse lint` still checks a repository.
- The Kabuki page is gone, with `/kabuki`. Running Kabuki apps still connect, and an agent reads and drives them through the `kabuki_*` MCP tools.
- `--db` and `DEVTOOLS_DB` are gone: DevTools keeps no database.
- All RPC is at `/rpc`: shots are asked for there, not at `/rpc/kabuki/shots`.

**Minor**

- Fake Apps runs any app that has a `build:fake` script: give its folder, and DevTools builds it and serves it at `/fakes/<id>/` until you stop it. Its page shows the tabs it is open in and a picture of every Story, folded by how the app opens and taken again all at once, a fold at a time or alone, and rebuilds it in place. Those that ran before are kept under Recent.
- Open tabs lists every Kabuki app open in a browser, on any device that reaches DevTools. Open one to see its Actors, do what they can do, and change its fake world from here.
- Add the MCP server with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`. Its `kabuki_*` tools read and drive a running app, and five more start and stop a Fake App, list its Stories and take a picture of each.
- `devtools kabuki <url> --shots` saves a picture of every Story of an app, on a phone and a desktop.
- Running `devtools` again while it runs, or on a port something else uses, says so and stops.

**Patch**

- `--shots` takes every picture about twice as fast, and faster still while its tabs are open from the last run.
