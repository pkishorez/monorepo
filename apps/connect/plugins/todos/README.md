# @kestack/connect-plugin-todos

The todos Plugin: a short list of to-dos kept on each Computer, with a Plugin API for its screens and a Plugin MCP for agents

## Big picture

The first Plugin, and the one to copy. It is small on purpose: one table, an
API, an MCP and a Plugin UI, so every part of a Plugin can be seen working
end to end without a Plugin's own complexity in the way. What a Plugin, its
Contract, its Server, an Instance and a Release are is in
[../../CONTEXT.md](../../CONTEXT.md); why it is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0012 (it keeps its own data),
0020 (a server on the address it is given), 0022 (it runs as named
Instances) and 0033 (it ships as a Package).

It is built on the plugin kit in `@kestack/connect-plugin`: `Plugin.define`
says what it is, `Plugin.server` how it runs, and `Plugin.table` hands it a
Std Table, SQLite in `PLUGIN_DATA/plugin.db` under `ke-connect`, IndexedDB
when it runs in a tab in fake mode. The Plugin API and the MCP tools call the
same to-dos, so a change from either reaches every open `Watch`.

Its Package, `dist/package/`, is the Release: `ke-connect` runs its
`server.mjs`, and the App's PluginHost draws its `ui.mjs` and `ui.css` in
the App's own page, both read from Connect Cloud's registry by its hash.
Fake mode imports `./server` and `./ui` from source instead.

Its page is its own Kabuki tree, made with `PluginUi.tree`, at
`/plugins/todos` ([docs/a-kabuki-page.md](../../plugin/docs/a-kabuki-page.md)):
`/plugins/todos?at=/<computer>/<name>` is one Instance's to-dos. The App draws
two Views of the root page: its nested panel lists every Computer and its
todos Instances, each a link to its page, and its page area shows the open
Instance's to-dos. At its root it opens the first Instance its list shows, in
place of the root, as every Plugin opens its first entry
([ADR 0031](../../docs/adr/0031-plugins-to-work-computers-to-set-up.md)). The App places the two; the
Plugin never lays out its own screen. The UI keeps each Instance's to-dos in a std-toolkit Replica on the
device, filled from `Watch`, and shows the images and videos in the
Instance's assets folder below the list, from the refs `Assets` gives
([ADR 0025](../../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)).
Offline, or while the Computer or the Instance is away, it shows that copy
with its age and turns writes off; a copy is deleted only when a live list
of Instances no longer has it. All it takes from the App is
`@kestack/connect-plugin/ui`'s `PluginLinks` and the Account's `Store`.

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

| Export    | What it does                                                                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `default` | The Plugin's page, made with `PluginUi.define` and `PluginUi.tree`: its root page with the pages under it, its page View and its nested panel. |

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
- There is no `main.ts`: `pnpm build` runs `connect-plugin build`, which
  wraps `src/server.ts` in `serve` and writes `dist/package/server.mjs` and
  its `plugin.json`.
- `Plugin.starting` is the Instance's Status while it starts; it is Ready
  once `make` returns and it listens. `Plugin.cannotRun(why)` fails it.
- `src/tests/server.test.ts` runs the server with `listen` against a temp
  `PLUGIN_DATA` and a fake Host API, and calls it over RPC and MCP.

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
    replicas: [TodosReplica],
  }),
);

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
- Its title and icon are the App's, in its `hosted` table; the Plugin ships
  neither.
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
