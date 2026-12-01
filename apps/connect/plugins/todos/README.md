# @kestack/connect-plugin-todos

The todos Plugin: a short list of to-dos kept on each Computer, with a Plugin API for its screens and a Plugin MCP for agents

## Big picture

The first Plugin, and the one to copy. It is small on purpose: one table, an
API, an MCP and a Plugin UI, so every part of a Plugin can be seen working
end to end without a Plugin's own complexity in the way. What a Plugin, its
Contract, its Server, an Instance and a Release are is in
[../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0012 (it keeps its own data),
0014 (one file per Release), 0020 (a server on the address it is given) and
0022 (it runs as named Instances).

It is built on the plugin kit in `@kestack/connect/plugin`: `Plugin.define`
says what it is, `Plugin.server` how it runs, and `Plugin.table` hands it a
Std Table, SQLite in `PLUGIN_DATA/plugin.db` under `ke-connect`, IndexedDB
when it runs in a tab in fake mode. The Plugin API and the MCP tools call the
same to-dos, so a change from either reaches every open `Watch`.

`ke-connect` runs `dist/todos.mjs`, the Release; Connect Cloud's App imports
`./api` and `./ui`, and its fake mode runs `./server` in the tab.

The UI keeps each Instance's to-dos in a std-toolkit Replica on the device,
filled from `Watch`. Below the list it shows the images and videos in the
Instance's assets folder, from the refs `Assets` gives
([ADR 0025](../../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)). Offline, or while the Computer or the Instance is away,
it shows that copy with its age and turns writes off; a copy is deleted only
when a live list of Instances no longer has it. It needs `PluginLinks` and a
`Store` from the App.

## Exports

### `./api`

| Export         | What it does                                                                               |
| -------------- | ------------------------------------------------------------------------------------------ |
| `TodosPlugin`  | The Plugin Contract: its name, what it is about, its API and its MCP tools.                |
| `TodosApi`     | The Plugin API: `Watch`, `Add`, `SetDone`, `Remove`, and `Assets`, the refs of its assets. |
| `TodosTools`   | The MCP tools: `list_todos`, `add_todo`, `complete_todo`, `reopen_todo` and `remove_todo`. |
| `Todo`         | One to-do: its id, title, whether it is done, and when it was added.                       |
| `TodoNotFound` | The error for a to-do the Instance does not have.                                          |
| `Title`        | A to-do's title: trimmed, one to 200 characters.                                           |
| `TITLE_MAX`    | The longest a title may be, 200.                                                           |

### `./server`

| Export    | What it does                                                                      |
| --------- | --------------------------------------------------------------------------------- |
| `default` | The Plugin Server: its table, API handlers and MCP tools, for `serve` or `inTab`. |

### `./ui`

The Plugin UI, which the App mounts at `/plugins/todos`; its exports are listed in [src/ui/](src/ui/).

## Usage

### Lay out a Plugin like this one

Every Plugin has the same four parts in `src/`: `plugin.ts`, what it is;
`server.ts`, how it runs; one plainly named folder for its own logic, here
`todos/`; and `ui/`, its screens. The server is lifted from `src/server.ts`.

```ts
// src/plugin.ts: the Plugin Contract, the ./api door
export const TodosPlugin = Plugin.define({
  name: 'todos',
  about: 'A short list of to-dos kept on each Computer: …',
  api: TodosApi,
  tools: TodosTools,
});

// src/server.ts: the default export is the Plugin Server
export default Plugin.server(
  TodosPlugin,
  Effect.gen(function* () {
    yield* Plugin.starting('opening its to-dos');
    const table = yield* Plugin.table(todosTable);
    const todos = yield* openTodos.pipe(Effect.provideContext(table));
    return {
      api: {
        Watch: () => todos.watch,
        Add: ({ title }) => todos.add(title),
        SetDone: ({ id, done }) => todos.setDone(id, done),
        Remove: ({ id }) => todos.remove(id),
      },
      tools: {
        list_todos: () => Effect.map(todos.list, (all) => ({ todos: all })),
        add_todo: ({ title }) => todos.add(title),
        complete_todo: ({ id }) => todos.setDone(id, true),
        reopen_todo: ({ id }) => todos.setDone(id, false),
        remove_todo: ({ id }) => Effect.as(todos.remove(id), { removed: id }),
      },
    };
  }),
);
```

- `package.json` exports `./api` (`src/plugin.ts`), `./server`
  (`src/server.ts`) and `./ui`; a Plugin with a Plugin Fake adds `./fake`.
  The UI imports the Contract through `./api`, as another Plugin would.
- There is no `main.ts`: `vite.config.ts` uses `pluginPack` from
  `../../scripts/plugin-pack.ts`, which wraps `src/server.ts` in `serve`.
- `Plugin.starting` is the Instance's Status while it starts; it is Ready
  once `make` returns and it listens. `Plugin.cannotRun(why)` fails it.
- `src/tests/server.test.ts` runs the server with `listen` against a temp
  `PLUGIN_DATA` and a fake Host API, and calls it over RPC and MCP.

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
