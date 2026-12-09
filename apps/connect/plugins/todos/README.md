# @kestack/connect-plugin-todos

The todos Plugin: a short list of to-dos kept on each Computer, with a Plugin API for its screens and a Plugin MCP for agents

## Big picture

The first Plugin, and the one to copy. It is small on purpose: one table, an
API, an MCP and a Plugin UI, so every part of a Plugin can be seen working
end to end without a Plugin's own complexity in the way. What a Plugin, its
Contract, its Server, an Instance and a Release are is in
[../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0012 (it keeps its own data),
0022 (it runs as named Instances), 0033 (it ships as a Package) and 0035 (it
tells one story as two Kabuki trees with the same nouns).

Its server's tree is one Actor, the `TodoList`: one Instance's to-dos. It is
`Opening` until it has read them from its table, then `Open`, holding the
list, or `Failed` with why when the table cannot be read; each change is written to the table before the list shows it, so the
table is the truth across a restart. Its Operations are the Contract: each
Plugin API call and MCP tool is one line onto one of them, so a change from
either reaches every open `Watch`. It needs nothing but its host,
`ConnectServerHost`: the table (SQLite in `PLUGIN_DATA/plugin.db` under
`ke-connect`, IndexedDB in a tab in fake mode), its Status Line and its
assets. So it has no services, no `serve.ts` and no `./fake` door.

Its page is its own site, `todos-plugin.kishore.app`, which Connect's page
runtime opens: it asks Connect who you are and where your Computers are,
loads `ui.mjs` and `ui.css`, and links each Instance with a plugin key. The
page's tree, `Todos`, lists every Instance on every Computer in a sidebar,
grouped by Computer, and shows the to-dos of the one you pick, which is
where a new to-do goes; the page remembers the pick in its own storage. On a
phone the sidebar is a drawer opened from the Computer's name in the title, and with one
Instance there is no sidebar. It keeps them in a std-toolkit Replica on the device, one Window
per Instance, filled from `Watch` while that Instance can be reached. Offline,
or while a Computer is away, its to-dos stay, read-only. All it
takes from the page is `ConnectUiHost` and the `Store`. It uses no other
Plugin: its Contract says `uses: []`.

Its Package, `dist/package/`, is the Release: `ke-connect` runs its
`server.mjs`, and the page draws its `ui.mjs` and `ui.css`, read from
Connect Cloud's registry by their hash. `pnpm dev` runs the page in fake mode:
the server runs in the tab, once per fake Computer.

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

| Export    | What it does                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin Server: its `TodoList` tree on its table, each API call and MCP tool one line onto it, for `serve` or `inTab`. |

### `./ui`

| Export    | What it does                                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin's page, made with `PluginUi.define` and `PluginUi.tree`: every Instance in a sidebar, and the to-dos of the one picked. |

## Usage

### Lay out a Plugin like this one

Every Plugin has the same shape: its Contract, its server as a Kabuki tree,
and its page as another, with the same nouns. A Plugin with no services of
its own, as todos, has no `serve.ts` or `fake.ts`: `index.ts` runs its tree
over the host's table.

```
icon.svg                          its icon, shipped in its Package
src/
  contract/index.ts               the Plugin Contract: the ./api door
  server/
    index.ts                      the Plugin Server: runs the tree, each call one line onto an Operation
    actor-todo-list/              the server's tree: one Actor, its Operations the Contract
    db/                           its Std Table and each entity on it
    tests/                        the server end to end, over RPC and MCP
  ui/
    page.tsx                      PluginUi.define(...): the ./ui door
    actor-todos/                  the page's tree
```

```ts
// src/server/index.ts
export default Plugin.server(
  TodosPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its to-dos');
    const table = yield* Plugin.table(todosTable);
    const host = yield* ConnectServerHost;
    const runtime = yield* Runtime.scoped(TodoList, {
      layer: Layer.mergeAll(
        Layer.succeedContext(table),
        Layer.succeed(ConnectServerHost, host),
      ),
    });
    const todos = runtime.root.operations;
    return {
      api: {
        Watch: () => Plugin.answer(todos.watch()),
        Add: ({ title }) => Plugin.answer(todos.add({ title })),
        // …
      },
      tools: {
        complete_todo: ({ id }) =>
          Plugin.answer(todos.setDone({ id, done: true })),
        // …
      },
    };
  }),
);
```

- `TodoList`'s Operations, `list`, `watch`, `add`, `setDone`, `remove` and
  `assets`, are the Contract; `Plugin.answer` only turns the tree's
  `Stopped`, which comes only as the server stops, into a defect.
- Only `TodoList` reads or writes the table: it requires the table's own
  key, `StdTableService(todosTable.logicalName)`, given as the host opened
  it. Its Worker reads the list while it is `Opening`; every Operation waits
  `until` it is `Open`, or fails with why once it is `Failed`.
- `package.json` exports `./api` (`src/contract/index.ts`), `./server`
  (`src/server/index.ts`) and `./ui`; a Plugin with services adds `./fake`.
  The UI imports the Contract through `./api`, as another Plugin would, and
  never imports `server/`.
- There is no `main.ts`: `pnpm build` runs `connect-plugin build`, which
  wraps `src/server/index.ts` in `serve` and writes
  `dist/package/server.mjs`, its `icon.svg` and its `plugin.json`.
- `src/server/actor-todo-list/tests/` runs the tree on an in-memory table,
  `Opening` included; `src/server/db/tests/` keeps its table safe to ship;
  `src/server/tests/` runs the server with `serving` from
  `@kestack/connect-plugin/testing/node` and calls it over RPC and MCP.

### Lay out its page

The `ui` door exports its page; the page runtime loads it on the Plugin's
own origin and draws it at `/`. Every part below is lifted from `src/ui/`.

```ts
// src/ui/page.tsx: the ./ui door
export default PluginUi.define(
  TodosPlugin,
  PluginUi.tree(TodosPlugin, {
    page: TodosShape,
    live: Todos,
    View: TodosView,
  }),
);

// src/ui/actor-todos/actor.tsx: the root reads the Instances and gives the saved copy
export const Todos = TodosShape.build({
  data: { instances: PluginUi.readInstances(TodosPlugin) },
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
  children: {
    list: Actor.child(TodoList, {
      props: ({ data }) => ({ instances: data.instances.value }),
    }),
  },
});

// children/actor-todo-list/actor.tsx: reachable Instances live, the rest saved
export const TodoList = TodoListShape.build({
  init,
  on: updates,
  data: {
    live: PlacedTodos.follow(({ props }) => ({
      places: placeKeysOf(props.instances, true),
    })),
    away: PlacedTodos.follow(({ props }) => ({
      places: placeKeysOf(props.instances, false),
    })),
    remembered: Remembered,
  },
});
```

- `TodosReplica` has one Collection, `todos`, with a Window `by: 'place'`,
  `computer/name`: each Window's Strategy watches that Instance while
  `PluginUi.gate` says it can be reached, and waits otherwise.
- The away read is apart so an Instance never seen on this device leaves no
  list `Pending`: only the reachable ones show a skeleton.
- `Picked` shows one Instance and remembers it in `localStorage`; with none
  picked, the one remembered shows, else the first reachable one. Both
  reads cover every Instance, so the sidebar counts each one's open to-dos.
- `AddAsked` adds to the Instance shown; marks and removes go to the row's
  own Instance, and are refused while it is away.
- `pnpm dev` runs it on three fake Computers: Ada-MacBook and Studio
  reachable, Basement NAS not.

### Release it

A Computer runs only a released build, so a change to anything the server
bundles needs a Release in the same PR.

```sh
pnpm -F connect-dev release:plugin todos "What changed, in one line"
pnpm -F connect-dev check:plugins   # run by lint: fails when the build is not the latest Release
```

- `release:plugin` builds `dist/package/` and appends a Release to
  `releases.json`: the sha256 of its `plugin.json`, the line, its `minConnect`, and what the
  build says todos is about and whether it has an MCP. A build already
  there is refused.
- `check:plugins` builds every Plugin twice, fails when the two differ, and
  fails when the build is not the latest in its Release Log, so the deploy
  publishes the very Package Computers are told to run.
