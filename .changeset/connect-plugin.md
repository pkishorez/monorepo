---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new. It is the kit a Connect Plugin is built with: a Plugin is its actions, its tables and a UI. It has three doors, `.`, `./server` and `./ui`. The CLI builds and checks a Plugin made with it.

**Breaking**

- The kit's only doors are `.`, `./server` and `./ui`. `./host`, `./link`, `./packages`, `./version-log`, `./page`, `./page-runtime`, `./tab`, `./node`, `./testing`, `./testing/node` and `./build` are gone. What the CLI and Cloud share is in `@kestack/connect-protocol`: the Host API and a Plugin server's variables in `./heartbeat`, the Tunnel's paths in `./forward` and `plugin.json` in `./package`. The page runtime moved into Cloud.
- A Plugin is no longer an RpcGroup and a Toolkit. `Plugin.define` takes `actions` and builds both, and `api`, `tools` and `uses` are gone.
- `Plugin.answer`, `ConnectServerHost`, `ConnectUiHost`, `PluginUi`, `Plugin.directory`, `Plugin.assets` and `Plugin.cannotRun` are gone. A Plugin server fails to start with `PluginCannotRun`.
- A Plugin server's `/http` routes are gone.
- The `connect-plugin` bin is gone, with `connect-plugin dev` and `connect-plugin build`. `ke-connect build` and `ke-connect check` build and check a Plugin now.
- A Plugin has no `versions.json`: its Minimum CLI is `minCli` in `Plugin.define`.
- `ui.mjs` bundles its own React and every other module: no module is lent to it, and `plugin.json` no longer lists `shared`.
- A Plugin's server is `src/server.ts`, or `src/server/index.ts` when it grows past one file, its UI `src/ui/index.tsx` and its icon `src/assets/icon.svg`.

**Minor**

- `Action.make(name, { about, input, output, error, for, changes })` declares one action. `for` is `rpc` (the UI), `mcp` (agents) or `both`, by default; an action agents can call must say what it does in `about`, checked by its type. `changes` marks it destructive for agents, else read-only. `Action.stream` declares a stream, for the UI only.
- `Plugin.define({ name, title, about, minCli, tables, actions, reach })` gives the Plugin's RpcGroup, from its `rpc` and `both` actions and every stream, and its Toolkit, from its `mcp` and `both` actions.
- `./server`: `Plugin.server(definition, { layer, handlers })` takes one typed handler for every action. A handler may use the kit's services, each declared table, and what its `layer` gives.
- `Plugin.table` opens a declared table and refuses any other. `Plugin.files` writes, reads, lists and removes the Plugin's Files in `files/` in its data folder, and gives each a `/c/<computer>/files/<path>` url. `Plugin.status` sets its Status line. `Plugin.caller` says who called.
- `Plugin.test(definition, server)` runs a Plugin server in memory and gives the client its UI would use, each tool as an agent calls it, and the lines and Files it wrote. Its `mcp` answers the same streamable HTTP MCP at `/mcp` as on a Computer, as a web handler.
- A Plugin's MCP at `/mcp` also speaks the sessionless MCP `2026-07-28`: each POST carries its own metadata and is answered on its own, with no `initialize` or session first. The 2025 revisions, with their sessions, still work.
- Under the CLI, the server answers its actions over RPC on `/rpc` and its tools over MCP on `/mcp`, behind its token, and serves `/assets` and `/files` from its data folder.
- `./ui`: `Plugin.ui(definition, View)` mounts a Plugin's Kabuki tree. A tree that needs its own services, such as the device's storage, gets them with `Plugin.ui(definition, View, { layer })`, checked by its type. `Plugin.client(definition).on(computer)` calls one Computer, with each action's own error. `.everywhere.<stream>()` follows a stream on every Computer, keeping the last value of one that goes away on this device. `Plugin.computers` lists the Computers that run the Plugin, each with its `kind` (`mac`, `linux` or `windows`) when Cloud knows it.
- `Transport` is how the UI reaches its Computers: `Transports.real` calls `/c/<computer>/rpc` on its own origin with its cookie, and `Transports.fake` runs over protocols a test or Story gives, `Plugin.test`'s among them.
- `PageShell` is the layout every Plugin's page shares.
- `Plugin.appUrl(name, params)` gives the address of another Plugin's page beside this one, on the same stage, such as `video-plugin.<zone>/?add=…`, for a link the User follows. It is `null` away from a Plugin's page.
