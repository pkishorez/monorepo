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
[`@kestack/connect-plugin-contract`](../../contracts/plugin/README.md). The words are in
[../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0042 (a Plugin is actions, tables
and a UI), 0037 (a Plugin runs once on a Computer) and 0033 (a Plugin ships
as one build). The CLI builds and checks a Plugin: `ke-connect build` and
`ke-connect check` ([../../cli/README.md](../../cli/README.md)).

A Plugin's page runs only inside a Frame the Hub mounts, and talks only to
its Host, the Hub, over `HostRpc` on the `MessagePort` it hands the Hub. It
fetches nothing itself: no URL, cookie or zone. On the web the Frame is
sandboxed, so the page has no network and keeps nothing across a reload
(Storage mode `ephemeral`); in the native Shell it is an installed Local page
that keeps its Offline copy in OPFS (`persistent`). The Host tells the page
when its Computers serve a newer Version, and the page reloads into it
([ADR 0067](../../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).
So `mount` must leave nothing behind a reload needs.

A Plugin that needs something on the Computer lists `checks` in
`Plugin.server`: each gives `true` or what to do about it. The CLI runs them
before the Plugin starts and before it takes an update
([ADR 0056](../../docs/adr/0056-a-plugin-checks-its-computer-before-it-starts.md)).

Every App is drawn inside the same Page, which the kit owns: the title, the
line under it that names the Computer or says what is wrong, and a drawer
with every Computer and what this device keeps. When there is nothing to
show, the Page says why in the App's place. So an App never draws a header, a
list of Computers or an offline banner
([ADR 0057](../../docs/adr/0057-every-app-gets-one-page-from-the-kit.md)).

In the Shell, what a page keeps on this device lives in SQLite files in
OPFS, in one pool named `connect-plugin`, because iOS wipes a frame's
IndexedDB at every launch and keeps OPFS
([ADR 0050](../../docs/adr/0050-apps-keep-their-data-on-this-device-in-sqlite-on-opfs.md));
each account's rows are one file there, `replica/<account>`
([ADR 0068](../../docs/adr/0068-a-plugin-page-keeps-one-file-per-account.md)). On
the web the kit keeps the same rows in memory for the Frame's life.
SQLite and its worker are inlined into each Plugin's `ui.mjs`.

`PageShell` keeps clear of the notch and the home indicator with
`--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left`, each
falling back to `env(safe-area-inset-*)`. In the Hub's frame they are the
room the Hub measures at each edge of the frame: the screen's edge, or on a
phone the Hub's tab bar, which floats over the foot of the frame, or the
software keyboard while it is up, which a frame on iOS never sees itself. An
immersive view has the whole screen, so it keeps only to the screen's own
edges, `--screen-top`, `--screen-right`, `--screen-bottom` and
`--screen-left`: `Immersive` and `PageShell`'s `immersive` set `--safe-*` to
them for everything inside. Everything a page and the Hub say to each other is in
[`@kestack/connect-host-contract`](../../contracts/host/README.md), and the
kit's side of it in `kit/ui`'s `services/host/`.

## Install

```sh
pnpm add -D @kestack/connect-plugin effect react @kestack/std-toolkit
```

- `effect`: actions are Effect Schemas, and handlers are Effects and Streams.
- `react`: a Plugin's UI is a Kabuki tree drawn with React.
- `@kestack/std-toolkit`: the tables a Plugin declares.
- `Replica`, which a UI keeps its rows with, comes from `./ui`. A query that
  uses TanStack DB's own functions, such as `eq`, also needs `@tanstack/db`.

`./ui`'s layout pieces draw with `@kestack/web-platform`, `@kestack/use-gesture` and `lucide-react`, which the kit brings.

## Exports

### `.`

| Export            | What it does                                                                                                                                                                                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Action.query`    | Declares one action that only reads: its input, output and error, and who calls it (`rpc`, `mcp` or `both`).                                                                                                                                                                                                           |
| `Action.mutation` | Declares one action that changes something, with its `risk`: `safe` runs at once, `warning` and `danger` wait for the User to approve a Card in the Chat. A `warning` or `danger` one may give an `example` input, which the fake agent proposes.                                                                      |
| `Action.stream`   | Declares a stream the UI follows.                                                                                                                                                                                                                                                                                      |
| `Plugin.define`   | Declares a Plugin: its name, title, about, Minimum CLI, tables and actions, with the RpcGroup and Toolkit they make. `takesLinks: true` offers it links shared from other apps on the phone; `runs` says it runs only as a process or only in Docker. `keys`, `agents`, `files` and `network` say what it asks to use. |

### `./server`

| Export              | What it does                                                                                                                                                                                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Plugin.server`     | Pairs a definition with one typed handler per action, an optional Layer the handlers use, the `services` that Layer builds on (the Plugin's edges, such as a program it runs), and the `checks` a Computer must pass before it starts.                                  |
| `Plugin.hasProgram` | A setup check that a program is on the Computer's PATH, or the message to show when it is not.                                                                                                                                                                          |
| `Plugin.test`       | Runs a Plugin server in memory and gives its client, its tools, its MCP as a web handler, its `checks`, and the lines and Files it wrote. Its `layer` takes the place of the server's `services`, so the server runs on fakes, and `models` is the Models list it sees. |
| `Plugin.table`      | Opens one of the Plugin's declared tables, and refuses any other.                                                                                                                                                                                                       |
| `Plugin.files`      | The Plugin's Files in its data folder: write, read, list, remove, the url of each, and, on a Computer, its path on disk.                                                                                                                                                |
| `Plugin.status`     | Sets the line of the Plugin's Status.                                                                                                                                                                                                                                   |
| `Plugin.apps`       | Gives the address of the one MCP over every Plugin, with a fresh Credential; only Bot sees other Plugins there.                                                                                                                                                         |
| `Plugin.caller`     | Says who called the action being answered.                                                                                                                                                                                                                              |
| `Plugin.key`        | Reads a Key the Plugin declared in `keys`, given by the CLI as `CONNECT_KEY_<NAME>`, as a Redacted value, or fails with `KeyMissing`.                                                                                                                                   |
| `Plugin.models`     | The Computer's Models list, in order; empty when its CLI is too old to say.                                                                                                                                                                                             |
| `serve`             | Runs a Plugin server under the CLI; the build's `server.mjs` calls it.                                                                                                                                                                                                  |
| `Tables`            | The Service behind `Plugin.table`.                                                                                                                                                                                                                                      |
| `Files`             | The Service behind `Plugin.files`.                                                                                                                                                                                                                                      |
| `Status`            | The Service behind `Plugin.status`.                                                                                                                                                                                                                                     |
| `Apps`              | The Service behind `Plugin.apps`.                                                                                                                                                                                                                                       |
| `AppsAway`          | The error when the one MCP cannot be reached yet, with `why`.                                                                                                                                                                                                           |
| `Caller`            | The Service behind `Plugin.caller`.                                                                                                                                                                                                                                     |
| `Models`            | The Service behind `Plugin.models`.                                                                                                                                                                                                                                     |
| `KeyMissing`        | The error when a declared Key was not given, with its `name`.                                                                                                                                                                                                           |
| `PluginCannotRun`   | The error a Plugin server fails to start with, its `why` shown as the Plugin's Status.                                                                                                                                                                                  |
| `FileFailed`        | The error a File fails with: a path out of `files/`, or a file that is not there.                                                                                                                                                                                       |

### `./ui`

| Export              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Plugin.ui`         | Makes the Plugin's UI from its root Kabuki View, what it `shows` and its Collections: the kit's Page around the App, mounted once per account on that account's file, and answers the Host's Tidy. Its `start` mounts it in the Frame; the build's page calls it.                                                                                                                                                                                                                       |
| `Card.for`          | Draws the body of the Card the Chat shows before a `warning` or `danger` mutation runs: `render({ input, data })`, with an optional `load(input, { computer })` run first with the `Transport`, so it may call the Plugin's own `Plugin.client`. `Plugin.ui` takes them in `cards`. With no Card, or when `load` fails, the Chat lists the input's fields by their schema `title`.                                                                                                      |
| `Plugin.One`        | The Props of an App that shows one Computer: the `computer` picked, and all `computers`.                                                                                                                                                                                                                                                                                                                                                                                                |
| `Plugin.All`        | The Props of an App that shows every Computer together: `computers`.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `Place`             | The Schema of one Computer in those Props: its name, whether it is `reachable`, whether Connect has `confirmed` that since this page opened, and what is wrong there.                                                                                                                                                                                                                                                                                                                   |
| `Plugin.collection` | Keeps the rows of one whole-list stream on this device, for each Computer: a replica-toolkit Collection in the kit's Group `{ computer }`, its rows typed by the stream's output.                                                                                                                                                                                                                                                                                                       |
| `Replica`           | [`@kestack/replica-toolkit`](../../../../foundation/toolkits/replica-toolkit/README.md)'s own `Replica`, for the Plugin's queries, Mutations, Transactions and Singles. Take it from here, so the page has one copy of it.                                                                                                                                                                                                                                                              |
| `ReplicaMemory`     | Its Storage in memory: `ReplicaMemory.shared()` opened twice is a page opened again, in a test.                                                                                                                                                                                                                                                                                                                                                                                         |
| `Plugin.layer`      | The Layer `Plugin.ui` gives an App, in memory, over a given Transport, and a given `storage` to open it again: for tests and Stories.                                                                                                                                                                                                                                                                                                                                                   |
| `Plugin.client`     | Calls the Plugin on one Computer with `.on(computer)`, with each action's own error.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `Transport`         | The Service the UI reaches its Computers through: each fresh Session, the Reach, calls and streams to one Computer, and `reload`, which restarts the Plugin there.                                                                                                                                                                                                                                                                                                                      |
| `Transports.host`   | Asks the Host for the account's Computers and calls each through it over `HostRpc`: the Hub passes the Plugin's encoded payloads on, unread. `Plugin.ui` uses it.                                                                                                                                                                                                                                                                                                                       |
| `Transports.fake`   | Runs over the protocols a test or Story gives, and its Computers for one account, or the Sessions it gives.                                                                                                                                                                                                                                                                                                                                                                             |
| `Host`              | The Service for what the Hub around the page gives, over the `MessagePort` the page hands it with `FrameConnect`: the Computers and the Storage mode, calls and streams, file reads and links, the phone (`feel` a tap, `notify`, the `links` shared to this app and `takeLink` for each, downloads), chat, the page's insets, version and Tidy, and `openLink` and `saveFile` outside the page. On the web the phone calls do nothing, save `feel` on Android.                         |
| `fakeHost`          | A `Host` for tests and Stories, with what it was asked and what it felt and notified; it calls no Computer and has no agent unless a test gives one, keeps `ephemeral` storage unless given `storage`, and links a file as `fake-files://<computer>/<path>`.                                                                                                                                                                                                                            |
| `HostContext`       | The React context holding the page's `Host`, which `Plugin.ui` fills.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `useHost`           | Gives the page's `Host` from `HostContext` in a React component, or `null` outside one.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `useImmersive`      | `useImmersive(wanted)` asks the Hub to slide its tab bar away while `wanted` is true.                                                                                                                                                                                                                                                                                                                                                                                                   |
| `Account`           | The Service holding the account the App is mounted for.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Files`             | The Service where the App keeps a Computer's Files on this device: its private folder in OPFS, which only the Shell keeps across a reload. `at(computer)` keeps a file by key (`keep`, `kept`, `get`, `drop`), which the phone downloads inside Connect's apps.                                                                                                                                                                                                                         |
| `KeptFile`          | The Schema of one kept file: `Keeping` with its progress, `Kept` with its size, or `Failed` with why.                                                                                                                                                                                                                                                                                                                                                                                   |
| `KeepFailed`        | The error when a file could not be kept on this device, with `why`.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `Computer`          | The Schema of one Computer.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `Session`           | The Schema of what the Host says of the account: the Active Account, its Computers running the Plugin, and the Version they serve.                                                                                                                                                                                                                                                                                                                                                      |
| `Reach`             | The Schema of whether this page reaches Connect: it answers, this device is offline, or it is silent and why.                                                                                                                                                                                                                                                                                                                                                                           |
| `PageShell`         | The layout of an App inside its Page: buttons at the top right (`end`), a page opened from another (`inner`, with its own title, line and way back), a dock at the foot, and the gutter. With `fill` it is as wide as it can be and never scrolls: what it holds does.                                                                                                                                                                                                                  |
| `PageStack`         | An App’s pages, each over the one before it and moving as one with its title. On a phone a page slides over and a swipe to the right goes back; from 768px it is a large page in the middle, which Escape or a press outside closes. The page below keeps its place. Each is a `PageShell`, with `inner` from the second on. `over` holds the App’s dialogs, drawers and toasts: beside `PageStack` they would be out of reach while a page is open.                                    |
| `Immersive`         | A view over the page with the whole screen, such as a player: on a phone the Hub slides its tab bar away while it shows (`shown`), and what is inside keeps to the screen's own edges. `PageShell`'s `immersive` does the same for a whole page, and `useImmersive(wanted)` only asks the Hub. Outside the Hub there is no tab bar to move.                                                                                                                                             |
| `Watch`             | Web Platform's Watch in the Hub: a video's own page that a swipe down, its chevron or Escape shrinks into a mini player, the same video playing on. While it is a page the Hub slides its tab bar away and it keeps to the screen's own edges; minimized, the tab bar comes back and the mini player sits above it. The App keeps `minimized` and is told `onMinimizedChange` and `onClose`. It is drawn over the App's stacked pages wherever it is put, such as `PageStack`'s `over`. |
| `NotSaved`          | One red line for a change a Computer did not take, with Try again.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Link`              | The way to link outside the page: an `<a>` that asks the Hub to open its `href`, http or https only, in a new tab on the web or the system browser in the phone app. A framed page has no popups, so a plain `target="_blank"` does nothing. Use it as Base UI's `render`, too.                                                                                                                                                                                                         |
| `useSaveFile`       | Gives `save({ name, data, type? })`, which hands a file the page made, text or bytes up to 8 MiB, to the Hub: a download on the web, the share sheet in the phone app where it shares files. A framed page cannot download.                                                                                                                                                                                                                                                             |
| `FileImage`         | An `<img>` of one of the Plugin's Files on a Computer, given the `file` address the server made with `files.url`: it asks the Hub for a link, the only kind of picture a framed page may load, and shows `fallback` while there is none. A page never loads a picture from another site.                                                                                                                                                                                                |
| `fakeConnect`       | Computers, their Status and this phone's network as a Fake's state and Controls, for an App's Stories. `withAgent(definition, world)` gives the world the fake agent that every Plugin's fake mode has: a short reply, then one of the Plugin's `warning` or `danger` mutations to approve, run on the fake Computer.                                                                                                                                                                   |

## Usage

### Declare a Plugin and its server

Each action is declared once, in `actions.ts`, and the server answers every
one, typed. This is the todos Plugin's.

```ts
export const setDone = Action.mutation('set_done', {
  about: 'Marks a to-do done or not done, and gives it back.',
  input: { id: Id, done: Schema.Boolean },
  output: Todo,
  error: TodoNotFound,
  risk: 'safe',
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
          yield* todosTable.entities.todos.getAndUpdate(
            { list: LIST, id },
            { done },
          ),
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
- A query is read-only for agents. A mutation says its `risk`: `safe` for a
  small edit, `warning` for one that spends time or money, `danger` for one
  that loses something. Its MCP tool carries `readOnlyHint`,
  `destructiveHint` for `danger`, and `_meta['connect/risk']`; `plugin.json`
  keeps `changes` and `confirm` for older CLIs.
- A `skill.md` beside `package.json` tells an agent what the app is and how
  to help with it; the build ships it in the Package.
- A handler may use the kit's services, every declared table, and what its
  `layer` gives; anything else is a type error.

### Check the Computer before starting

Library can do little without two programs, so it says how to install each
one that is missing. The User sees the messages in the Hub and on the app's
own page.

```ts
export default Plugin.server(LibraryPlugin, {
  checks: [
    Plugin.hasProgram(
      'yt-dlp',
      'yt-dlp is not installed. Run: brew install yt-dlp',
    ),
    Effect.map(freeSpace, (bytes) =>
      bytes > 1_000_000_000 ? true : 'Free up 1 GB on this Computer.',
    ),
  ],
  layer,
  handlers,
});
```

- Every check must pass; all that fail are shown together.
- They run before the Plugin opens its data, each within 10 seconds, and
  again every minute while one fails.
- A check that throws counts as failed, with its error as the message.
- `Plugin.test` never runs them by itself; it gives them as `checks`.

### Test it, build it and check it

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
- A server that reaches the world through `services` runs on fakes when the
  test gives them as `layer`:
  `Plugin.test(LibraryPlugin, server, { layer: fakeTools(knobs) })`.
- `tool` calls an action as an agent does, decoding its parameters.
- `protocol` serves the same server to `Transports.fake`, so a UI's Stories
  run on the real server.

```sh
ke-connect build
ke-connect check
```

- It bundles `src/server.ts`, or `src/server/index.ts` for a server that
  grows past one file, into `server.mjs`. Its default export is
  `Plugin.server(…)`.
- It bundles `src/ui/index.tsx` (or `index.ts`), whose default export is
  `Plugin.ui(…)`, into `ui.mjs` and `ui.css`, with an `index.html` that
  loads them and calls `start`. `ui.css` carries the theme of
  `@kestack/web-platform`, light and dark, with Inter, and the classes of
  the components the UI draws with; `src/ui/styles.css` adds the Plugin's
  own.
- It copies `src/assets/icon.svg`, writes each declared table's snapshot to
  `tables.json`, and writes `plugin.json` naming each file by its sha256.
- `check` also type-checks the Plugin, runs its tests, and checks the new
  `tables.json` against the last build, or the newest Release its
  `package.json` `repository` names.

### See the page's own Stories

```sh
pnpm -F @kestack/connect-plugin dev   # http://localhost:5188, and ?shows=all
devtools kabuki http://localhost:5188 --shots=.shots/one
devtools kabuki 'http://localhost:5188/?shows=all' --shots=.shots/all
```

- The kit's page, its Chat and its About have Stories of their own. `dev/`
  plays them on a small books Plugin from the kit's tests, one Computer at a
  time or every Computer together, so they are pictured once here, never
  copied into each Plugin.
- A Plugin's own Stories, in its `src/fake.ts`, start where the page shows
  the Plugin.

### Keep a Computer's rows on this device

A Plugin's UI keeps its rows in a Collection, so a page opened offline in the
Shell shows what this device last saw, and writes through Mutations, so a
change shows at once. Put them in `src/ui/replica/index.ts`. Lifted from
[the tests](src/tests/replica.test.ts).

```ts
import { Plugin, Replica } from '@kestack/connect-plugin/ui';

const Books = Plugin.collection('books', {
  plugin: BooksPlugin,
  from: watchBooks,
});

const BooksOn = Replica.query('BooksOn', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { books }) =>
    (q) =>
      q.from({ book: books.at({ computer }) }),
});

const shelf = Plugin.client(BooksPlugin);

const AddBook = Replica.mutation('AddBook', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String, title: Schema.String }),
  optimistic: ({ computer, title }, { books }) =>
    books
      .at({ computer })
      .insert({ id: crypto.randomUUID(), title, read: false }),
  run: ({ computer, title }) => shelf.on(computer).add_book({ title }),
  commit: (book, { computer }, { books }) =>
    books.at({ computer }).upsert([book]),
});

const RemoveBook = Replica.mutation('RemoveBook', {
  requires: { books: Books },
  args: Schema.Struct({ computer: Schema.String, id: Schema.String }),
  error: NoSuchBook,
  optimistic: ({ computer, id }, { books }) =>
    books.at({ computer }).delete(id),
  run: ({ computer, id }) => shelf.on(computer).remove_book({ id }),
  commit: (_, { computer, id }, { books }) =>
    books.at({ computer }).remove([id]),
});

export default Plugin.ui(BooksPlugin, BooksView, {
  shows: 'one',
  collections: [Books],
});
```

- A Collection follows a stream with no input whose every answer is the
  whole list of rows with an `id`. It fetches only while that Computer is
  online in a fresh Session and something on the page reads it.
- In the Shell each account has one file, `replica/<account>`, with every
  Computer's rows. What an older kit kept is deleted once, at the first open,
  and its rows are fetched again; the Computer picked is carried over.
- Everything else `Replica` does is in
  [its usage](../../../../foundation/toolkits/replica-toolkit/usage.md).
- The root Actor has `props: Plugin.One`, requires
  `Replica.requires(BooksOn, AddBook)` and reads `BooksOn` through its `data`,
  at `props.computer.id`. Disable writing while
  `props.computer.reachable` is false; the Page already says why.
  `yield* AddBook.effect.run({ computer, title })` runs from a Command.
- An App picks a Computer itself by emitting `ComputerPicked { computer }`.
- Give every Mutation a `commit` with what the Computer answered: `upsert` the
  row, or `remove` its id. It never covers a newer row from the list. Without
  one, a change the Computer saved shows as undone when its list cannot be
  read right after.
- List every `Plugin.collection` in `collections`. The rows of one that is no
  longer listed, as after a rename, are deleted from the device when the page
  opens with its Session.
- A Mutation that fails takes its change back and stays in
  `Replica.transactions([AddBook, RemoveBook])`, where `NotSaved` can offer
  Try again. Writes need the Computer online; nothing is queued while it is
  away.
- Each fresh Session prunes the rows and Files of Computers it no
  longer lists. A new account remounts the App on its own file.
- Tests give an App `Plugin.layer({ transport: Transports.fake(…),
  collections: [Books] })`: the same kit in memory. Give it the `layer()` of
  one `ReplicaMemory.shared()` as `storage` twice, the second time over `Transports.fake({ session: Stream.never, … })`,
  to see what a page opened offline shows.
- A Plugin's own `layer` may use what the kit gives (`Files`, `Account`,
  `Transport`, `Host` and the Collections), as Library's offline copies use `Files`.
- `Files.at(computer).keep({ key, title, path })` keeps one of the Plugin's
  Files on this device. On the web it streams it through the Host, and the
  sandboxed Frame keeps nothing past a reload. Inside
  Connect's apps the phone downloads it through a signed File link, even
  with Connect closed, and the page moves it into OPFS in 2 MB pieces,
  resuming from the last piece after a kill. `kept` shows each file;
  `get` gives a kept one as a `File` (ADR 0052).
- `Host` reaches the phone only through the Phone line of Host RPC;
  outside Connect's apps every phone call does nothing and `links` stays
  empty. An app that sets `takesLinks: true` gets each link shared to it on
  `Host`'s `links`, and calls `takeLink(id)` once it has kept it.
- `Plugin.ui` answers the Host's Tidy: it keeps what a Plan says
  (`Accounts { keep }`, `Computers { account, keep }`) of the page's Offline
  copy, and answers `Tidied`.
