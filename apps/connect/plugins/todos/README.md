# @kestack/connect-plugin-todos

The todos Plugin: a short list of to-dos kept on each Computer, with a Plugin API for its screens and a Plugin MCP for agents

## Big picture

The first Plugin, and the one to copy. It is small on purpose: one table, an
API, an MCP and a Plugin UI, so every part of a Plugin can be seen working
end to end without a Plugin's own complexity in the way. What a Plugin,
its Contract, its Server and its Release are is in
[../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0008 (one package, its doors),
0012 (it keeps its own data), 0014 (one file per Release) and 0016 (the API
and the MCP are two doors over its services).

The logic lives once, in the `Todos` service (`src/server/services/todos/`),
over one Std Table: SQLite in the Computer's Plugin data, IndexedDB when it
runs in a tab in fake mode. The Plugin API (`src/server/rpc/todos/`) and the
MCP tools (`src/server/mcp/todos/`) each turn their calls into that service
in a line. A change from either reaches every open `Watch`.

`ke-connect` runs `dist/todos.mjs`, the Release, in its own process; under
`pnpm -F connect dev:real` it runs `src/server/main.ts` from source instead.
Connect Cloud's App imports `./contract` and `./ui`.

## Exports

### `./contract`

| Export         | What it does                                                                               |
| -------------- | ------------------------------------------------------------------------------------------ |
| `TodosPlugin`  | The Plugin Contract: its name, what it is about, its API, and that it has an MCP and a UI. |
| `TodosApi`     | The Plugin API: `Watch`, `Add`, `SetDone` and `Remove`.                                    |
| `Todo`         | One to-do: its id, title, whether it is done, and when it was added.                       |
| `TodoNotFound` | The error for a to-do the Computer does not have.                                          |
| `Title`        | A to-do's title: trimmed, one to 200 characters.                                           |
| `TITLE_MAX`    | The longest a title may be, 200.                                                           |

### `./server`

| Export        | What it does                                                                    |
| ------------- | ------------------------------------------------------------------------------- |
| `TodosServer` | The Plugin Server: its services, API handlers and MCP tools, for a host to run. |

### `./ui`

The Plugin UI, which the App mounts at `/plugins/todos`; its exports are listed in [src/ui/](src/ui/).

## Usage

### Write a Plugin like this one

A Plugin Server is its Contract, the services that hold its logic, and two
thin doors over them. Lifted from `src/server/`.

```ts
// rpc/todos/real: the Plugin API, for its screens
export const todosHandlers = TodosApi.toLayer(
  Effect.map(Todos, (todos) => ({
    Watch: () => todos.watch,
    Add: ({ title }) => todos.add(title),
    SetDone: ({ id, done }) => todos.setDone(id, done),
    Remove: ({ id }) => todos.remove(id),
  })),
);

// services/todos/real: its table comes from whatever runs it
export const todosLive = todosOver(
  Layer.unwrap(
    Effect.as(Plugin.step('opening database'), Plugin.table(todosTable)),
  ),
);

// index.ts and main.ts
export const TodosServer = Plugin.server(TodosPlugin, {
  services: todosLive,
  api: todosHandlers,
  mcp: todosTools,
});
serve(TodosServer);
```

- `Plugin.table` asks the host for the table: `serve` gives SQLite in
  `<data>/plugin.db`, `inTab` gives IndexedDB.
- `Plugin.step` is shown as the Plugin's Status while it starts; it is Ready
  once its services are built and its socket listens.
- The MCP's tools (`mcp/todos/`) call the same `Todos`, so an agent's add
  shows on every open `Watch`.

### Release it

A Computer runs only a released build, so a change to anything the server
bundles needs a Release in the same PR.

```sh
pnpm -F connect release:plugin todos "What changed, in one line"
pnpm -F connect check:plugins   # run by lint: fails when the build is not the latest Release
```

- `release:plugin` builds `dist/todos.mjs` and appends a Release to
  `releases.json`: its sha256, the line, its `minConnect`, and what the
  build says todos is about and whether it has an MCP. A build already
  there is refused.
- `check:plugins` builds every Plugin twice, fails when the two differ, and
  fails when the build is not the latest in its Release Log, so the App's
  Plugin UI never ships ahead of the server Computers run.
- A deploy publishes the latest Release to R2 and refuses a mismatched build;
  `alchemy dev` offers it unpublished instead, since `ke-connect` runs the
  source there.
