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

Its page's tree, at `/plugins/todos`
([docs/a-kabuki-page.md](../../plugin/docs/a-kabuki-page.md)), is `Todos`:
every Computer and its todos Instances, in the App's nested panel, each a
link to `/plugins/todos?at=/<computer>/<name>`. There a `TodoScreen` adds a
to-do, and its `TodoList` shows the same list the server holds, from a
std-toolkit Replica on the device filled from `Watch`, with the files of the
Instance's assets folder below it
([ADR 0025](../../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)).
At its root it opens the first Instance listed
([ADR 0031](../../docs/adr/0031-plugins-to-work-computers-to-set-up.md)).
Offline, or while the Computer or the Instance is away, it shows the saved
copy with its age and turns writes off; a copy is deleted only when a live
list of Instances no longer has it. All it takes from the App is
`ConnectUiHost` and the Account's `Store`.

Its Package, `dist/package/`, is the Release: `ke-connect` runs its
`server.mjs`, and the App draws its `ui.mjs` and `ui.css` in its own page,
both read from Connect Cloud's registry by their hash. Fake mode imports
`./server` and `./ui` from source and runs the server in the tab.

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

| Export    | What it does                                                                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin's page, made with `PluginUi.define` and `PluginUi.tree`: its root page with the pages under it, its page View and its nested panel. |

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

### Lay out its screens

The `ui` door exports its page; PluginHost loads it and draws it at
`/plugins/<name>`, the path inside it in `?at=`. Every page below is the
Plugin's own, lifted from `src/ui/`.

```ts
// src/ui/page.tsx: the ./ui door
export default PluginUi.define(
  TodosPlugin,
  PluginUi.tree(TodosPlugin, {
    page: TodosShape,
    live: Todos,
    View: TodosView,
    Nested: TodosNestedView,
  }),
);

// src/ui/actor-todos/actor.tsx: the root gives each Instance's saved copy
export const Todos = TodosShape.build({
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
});

// src/ui/actor-todos/logic/shared/shape.ts: every page's definition
export const InstancePage = Page.define({
  path: '/:computer/:name',
  params: { computer: Schema.String, name: Schema.String },
});
export const TodosShape = Page.define({
  path: '/',
  pages: { Instance: InstancePage },
  data: { instances: PluginUi.instances },
  // …
});

// an Actor below a page reaches its own API on one Instance
const rpc = yield * PluginUi.rpc(TodosPlugin);
const todos = yield * rpc.at(atOf(key)); // null while it cannot be reached
```

- Its Instances arrive as data, `PluginUi.readInstances(TodosPlugin)`:
  every Computer of the Account and its todos Instances, with no Key.
- `View` draws the page area: the open Instance's to-dos as a `Page`. At the
  root, a Worker replaces the route with the first Instance listed
  (`Router.replace`, so Back never returns to an empty root); the `Page`
  asking to pick one shows only until it does. `Nested` draws the nested panel: a `Nested` of
  links, `Router.Link` to `PluginUi.route(...)`, one per Instance. Both are
  Views of the same root page, mounted at once.
- It sends one move to the App, `PluginUi.status(...)`, to open an
  Instance's Status Page.
- Its title is in its Contract and its icon is `icon.svg`, both shipped in
  its Package. The App's rail still takes the title from its own `hosted`
  table and draws no icon yet.
- `src/ui/actor-todos/tests/actor.test.ts` mounts its root page with
  `@kestack/connect-plugin/testing`, and `view.test.tsx` draws the real
  page in a `HostProvider`, as PluginHost does.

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
