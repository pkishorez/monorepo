# A Plugin is tables, actions and a UI

> Replaces [ADR 0008](./0008-a-plugin-is-one-package-with-four-doors.md),
> [ADR 0016](./0016-a-plugins-api-and-mcp-are-two-doors-over-its-services.md)
> and [ADR 0034](./0034-a-plugin-is-a-contract-a-kabuki-server-and-a-kabuki-tree.md),
> and [ADR 0035](./0035-a-plugin-tells-one-story-as-two-kabuki-trees.md) and
> [ADR 0040](./0040-a-version-carries-its-tables-and-a-forced-one-starts-afresh.md)
> in part.

A Plugin is three things: the **tables** it keeps on each Computer, the
**actions** it offers, and its **UI**. The kit,
`@kestack/connect-plugin`, has one door for each side:

- **Define**, `@kestack/connect-plugin`. `Action.make(name, { about?,
  input?, output, error?, for?, changes? })` and `Action.stream(name, {
  input?, output, error? })` declare actions. `Plugin.define({ name, title,
  about, minCli, tables, actions, reach? })` declares the Plugin.
- **Server**, `@kestack/connect-plugin/server`. `Plugin.server(def, {
  layer?, handlers })` and `Plugin.test(def, server, { layer? })`.
- **UI**, `@kestack/connect-plugin/ui`. `Plugin.ui(def, App)`,
  `Plugin.client(def)` and `Plugin.computers`.

An action is declared once and goes to RPC, to MCP or to both (`for`,
`'both'` by default). The types derive an Effect `RpcGroup` from the RPC
actions and an `effect/ai` Toolkit from the MCP ones. `about` is required,
as a type error, when an action goes to MCP. `changes: true` marks an
action that changes something, so MCP does not hint it as read-only. A
stream is RPC only.

The server gives one handler per action, keyed by its name; a missing or
mistyped handler is a type error. A handler is an Effect, or a Stream for a
stream. It may use the kit services, `Plugin.table`, `Plugin.files`,
`Plugin.status` and `Plugin.caller`, and whatever `layer` provides. The
layer is built once at start and closed at stop, so a big Plugin keeps its
Kabuki tree inside it.

The UI gets a typed client: `.on(computer).<action>(…)` calls one Computer,
and `.everywhere.<stream>()` merges a stream from every Computer, keeping
each away Computer's last copy read-only. The UI bundles its own React.

Before this, a Plugin wrote its Plugin API and its Plugin MCP apart, a
screen and an agent each had their own words for the same work, and a
Plugin UI borrowed React and other modules from the page shell at runtime.

## Considered Options

- **Keep the API and the MCP as two doors** (ADR 0016): rejected. Most
  actions are the same work for a screen and an agent. `for` keeps the
  rare one apart.
- **Lend shared modules to every Plugin UI**: rejected. It tied every Plugin
  to the shell's versions, and a kit change made a new Version of every
  Plugin.
- **Services as plain imports**: rejected. A Layer can be faked in tests
  and closed at stop.

## Consequences

- A Plugin's folder has seven parts, plus `migrations/` when needed:
  `plugin.ts`, `actions.ts`, `tables.ts`, `server.ts`, `ui/`, `assets/`,
  `tests/`.
- Tables are declared in `Plugin.define`, not `Plugin.server`, so the UI
  and the build see them too. `Plugin.table` still refuses a table not
  declared.
- `Plugin.answer`, `ConnectServerHost`, links, `uses`, the page runtime,
  the version log and the tab and host exports leave the kit. Building
  moves to the CLI as `ke-connect build` and `ke-connect check`.
- A Package is five things: `plugin.json`, `server.mjs`, `ui.mjs` with
  `ui.css`, `tables.json`, and `assets/`. A Computer needs no
  `node_modules`.
