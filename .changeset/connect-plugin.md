---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new: the kit a Connect Plugin is built with. A Plugin is its actions, its tables and a UI, in three doors, `.`, `./server` and `./ui`. `ke-connect build` and `ke-connect check` build and check a Plugin made with it.

**`.`**

- `Action.make(name, { about, input, output, error, for, changes })` declares one action. `for` is `rpc` (the UI), `mcp` (agents) or `both`, the default; an action agents can call must say what it does in `about`, checked by its type. `changes` marks it destructive for agents, else read-only. `Action.stream` declares a stream, for the UI only.
- `Plugin.define({ name, title, about, minCli, tables, actions, reach })` declares the Plugin, with its RpcGroup, from its `rpc` and `both` actions and every stream, and its Toolkit, from its `mcp` and `both` actions. `minCli` is the oldest CLI it runs on.

**`./server`**

- `Plugin.server(definition, { layer, handlers })` takes one typed handler for every action; a missing or mistyped one is a type error. A handler may use the kit's services, the declared tables and what its `layer` gives. The layer is built once at start and closed at stop.
- `Plugin.table` opens a declared table and refuses any other. `Plugin.files` writes, reads, lists and removes the Plugin's Files in its data folder, each with a `/c/<computer>/files/<path>` url. `Plugin.status` sets its Status line. `Plugin.caller` says who called.
- `Plugin.test(definition, server)` runs a Plugin server in memory and gives the client its UI uses, each tool as an agent calls it, its MCP as a web handler, and the lines and Files it wrote.
- Under the CLI, a Plugin server answers its actions over RPC on `/rpc` and its tools over MCP on `/mcp`, the sessionless MCP `2026-07-28` and the 2025 revisions alike, behind its token. It fails to start with `PluginCannotRun`, its `why` shown as its Status.
- A Plugin's server is `src/server.ts`, or `src/server/index.ts` once it grows; its UI is `src/ui/index.tsx` and its icon `src/assets/icon.svg`.

**`./ui`**

- `Plugin.ui(definition, View, { layer })` mounts the Plugin's Kabuki tree, with its own services in `layer`. The page bundles its own React.
- `Plugin.client(definition).on(computer)` calls one Computer, with each action's own error. `.everywhere.<stream>()` follows a stream on every Computer, keeping on this device the last value of one that goes away, read-only.
- `Plugin.computers` lists the Computers that run the Plugin, each with its name, whether it is online, and its kind.
- `Plugin.appUrl(name, params)` gives the address of another Plugin's page on the same stage, such as `video-plugin.<zone>/?add=…`, for a link you follow.
- `Transport` is how the UI reaches its Computers: `Transports.real` calls `/c/<computer>/rpc` on its own origin with its cookie; `Transports.fake` runs over the protocols a test or Story gives.
- `PageShell` is the layout every Plugin's page shares. `ComputerSwitcher` puts the page beside the list of its Computers when there are two or more, each with its status and a count, and `ComputerTitle` is the title that opens that list on a phone.
