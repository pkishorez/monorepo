# @kestack/connect-plugin

The kit to build a Connect Plugin: its actions and tables, its server and its UI

## Big picture

Every Plugin, in `apps/connect/plugins/`, is built on this kit and on
nothing else of Connect. A Plugin is three things: its actions, the calls
its UI and agents make; its tables, the data it keeps on each Computer; and
its UI, a Kabuki tree. The kit has one door for each part that runs in a
different place:

- `.` declares the Plugin, running nothing, so the server and the UI share
  one copy of every action.
- `./server` runs the actions' handlers: under the CLI, on a Computer, and
  in memory for a test.
- `./ui` mounts the Plugin's Kabuki tree and calls its Computers.

`./server` and `./ui` never import each other, so a UI bundle carries no
server code. What the CLI and Cloud share with a Plugin server, the Host
API, its variables, the Tunnel's paths and `plugin.json`, lives in
[`@kestack/connect-protocol`](../protocol/README.md). The words are in
[../CONTEXT.md](../CONTEXT.md); why a Plugin is shaped this way is in
[../docs/adr/](../docs/adr/), above all 0042 (a Plugin is actions, tables
and a UI), 0037 (a Plugin runs once on a Computer) and 0033 (a Plugin ships
as one build). The CLI builds and checks a Plugin: `ke-connect build` and
`ke-connect check` ([../cli/README.md](../cli/README.md)).

## Install

```sh
pnpm add -D @kestack/connect-plugin effect react
```

- `effect`: actions are Effect Schemas, and handlers are Effects and Streams.
- `react`: a Plugin's UI is a Kabuki tree drawn with React.

`./ui`'s layout pieces draw with `@kestack/web-platform`, `@kestack/use-gesture` and `lucide-react`, which the kit brings.

## Exports

### `.`

| Export          | What it does                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Action.make`   | Declares one action: its input, output and error, who calls it (`rpc`, `mcp` or `both`) and whether it changes data. |
| `Action.stream` | Declares a stream the UI follows.                                                                                    |
| `Plugin.define` | Declares a Plugin: its name, title, about, Minimum CLI, tables and actions, with the RpcGroup and Toolkit they make. |

### `./server`

| Export            | What it does                                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Plugin.server`   | Pairs a definition with one typed handler per action, and an optional Layer the handlers use.                               |
| `Plugin.test`     | Runs a Plugin server in memory and gives its client, its tools, its MCP as a web handler, and the lines and Files it wrote. |
| `Plugin.table`    | Opens one of the Plugin's declared tables, and refuses any other.                                                           |
| `Plugin.files`    | The Plugin's Files in its data folder: write, read, list, remove, and the url of each.                                      |
| `Plugin.status`   | Sets the line of the Plugin's Status.                                                                                       |
| `Plugin.caller`   | Says who called the action being answered.                                                                                  |
| `serve`           | Runs a Plugin server under the CLI; the build's `server.mjs` calls it.                                                      |
| `Tables`          | The Service behind `Plugin.table`.                                                                                          |
| `Files`           | The Service behind `Plugin.files`.                                                                                          |
| `Status`          | The Service behind `Plugin.status`.                                                                                         |
| `Caller`          | The Service behind `Plugin.caller`.                                                                                         |
| `PluginCannotRun` | The error a Plugin server fails to start with, its `why` shown as the Plugin's Status.                                      |
| `FileFailed`      | The error a File fails with: a path out of `files/`, or a file that is not there.                                           |

### `./ui`

| Export                | What it does                                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Plugin.ui`           | Makes the Plugin's UI from its root Kabuki View, mounted over the real or a given Transport, with a `layer` for its own services. |
| `Plugin.client`       | Calls the Plugin on one Computer with `.on(computer)`, or follows a stream on all with `.everywhere`.                             |
| `Plugin.computers`    | The Computers that run the Plugin, each with its name and whether it is online.                                                   |
| `Plugin.appUrl`       | The address of another Plugin's page beside this one, on the same stage, with the given query.                                    |
| `Transport`           | The Service the UI reaches its Computers through.                                                                                 |
| `Transports.real`     | Calls `/c/<computer>/rpc` on the page's own origin with its cookie, and keeps values in IndexedDB.                                |
| `Transports.fake`     | Runs over the protocols and Computers a test or Story gives.                                                                      |
| `Transports.inMemory` | Keeps the values `.everywhere` remembers in memory.                                                                               |
| `Computer`            | The Schema of one Computer.                                                                                                       |
| `PageShell`           | The layout every Plugin's page shares: a header, a 16px gutter, and a dock at the foot.                                           |
| `ComputerSwitcher`    | With two Computers or more, puts the page beside a list of them, each with its status and a count, to pick one.                   |
| `ComputerTitle`       | The page title that opens that list on a phone: the picked Computer's name.                                                       |

## Usage

### Declare a Plugin and its server

Each action is declared once, in `actions.ts`, and the server answers every
one, typed. This is the todos Plugin's.

```ts
export const setDone = Action.make('set_done', {
  about: 'Marks a to-do done or not done, and gives it back.',
  input: { id: Id, done: Schema.Boolean },
  output: Todo,
  error: TodoNotFound,
  changes: true,
});

export const TodosPlugin = Plugin.define({
  name: 'todos',
  title: 'Todos',
  about: 'A short list of to-dos kept on each Computer.',
  minCli: '0.0.6',
  tables: [todosTable],
  actions: [listTodos, addTodo, setDone, removeTodo, clearDone, watch],
});

export default Plugin.server(TodosPlugin, {
  layer: opened,
  handlers: {
    set_done: ({ id, done }) =>
      Effect.gen(function* () {
        yield* known(id);
        const todo = todoOf(
          yield* todosTable.todos.getAndUpdate({ list: LIST, id }, { done }),
        );
        yield* change((todos) =>
          todos.map((each) => (each.id === id ? todo : each)),
        );
        return todo;
      }),
  },
});
```

- An action with `for: 'mcp'` or `'both'` (the default) must say what it
  does in `about`; one with `for: 'rpc'` is for the UI alone. A stream is
  for the UI alone.
- `changes` marks a tool destructive for agents, else read-only.
- A handler may use the kit's services, every declared table, and what its
  `layer` gives; anything else is a type error.

### Test it

```ts
const tested = Plugin.test(TodosPlugin, server);

it('adds, marks and removes a to-do', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        const milk = yield* client.add_todo({ title: 'Buy milk' });
        expect((yield* client.set_done({ id: milk.id, done: true })).done).toBe(
          true,
        );
        expect(yield* tool('clear_done', {})).toEqual({ cleared: 1 });
      }),
    ),
  ));
```

- `client` is the client the UI gets from `Plugin.client(…).on(computer)`.
- `tool` calls an action as an agent does, decoding its parameters.
- `protocol` serves the same server to `Transports.fake`, so a UI's Stories
  run on the real server.

### Build and check it

```sh
ke-connect build
ke-connect check
```

- It bundles `src/server.ts`, or `src/server/index.ts` for a server that
  grows past one file, into `server.mjs`. Its default export is
  `Plugin.server(…)`.
- It bundles `src/ui/index.tsx` (or `index.ts`), whose default export is
  `Plugin.ui(…)`, into `ui.mjs` and `ui.css`. `ui.css` carries the theme of
  `@kestack/web-platform`, light and dark, with Inter, and the classes of
  the components the UI draws with; `src/ui/styles.css` adds the Plugin's
  own.
- It copies `src/assets/icon.svg`, writes each declared table's snapshot to
  `tables.json`, and writes `plugin.json` naming each file by its sha256.
- `check` also type-checks the Plugin, runs its tests, and checks the new
  `tables.json` against the last build, or the newest Release its
  `package.json` `repository` names.
