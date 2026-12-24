# @kestack/connect-sdk

Builds an app for Connect: its server, its UI, and the three files Connect runs

## Big picture

An App in Connect has two halves. Its server runs on the User's own Computer,
started by the Connect server, and keeps its data in a folder Connect gives
it. Its UI runs in a sandboxed frame inside the Cloud UI, and reaches its
server through the Computer's address. This package is the only part of
Connect an App imports: it says how each half is defined, runs them, and
builds them into the files Connect installs.

The definitions an App writes are free of Node and of the browser's page:
`defineAppServer` names a contract, a std-toolkit table, the handlers and,
when it has any, the files its UI may read; `defineAppUi` names the contract
and the React component to draw, given a Layer with what an App's UI may use.
The `connect-app build` command writes the Node and browser entries around
them.

One App's UI talks to its server on **every** Computer that runs it. The Cloud
UI is its host: it says which Computers there are and how to reach each, and
keeps the App's rows and files on the device, so an App opens and shows what it
knows with no Computer reachable. The App never sees an address or a key: it
names a Computer by its `computerId`, and a file by its Computer and its path.

The App's server asks the Connect server for its `Setup` over
[`connect-server/for-app-server`](../../contracts/README.md), with the pass in
`APP_PASS`, and serves with the key it is sent, which is new at every start.
The App's UI asks the Cloud UI over
[`cloud-ui/for-app-ui`](../../contracts/README.md), on a MessagePort. How an
App goes from here to a Computer is the story in
[docs/apps.md](../../docs/apps.md); what is not done yet is in
[its known gaps](../../docs/apps.md#the-connect-sdk-and-todos).

It is published to npm with the other packages when **Deploy to production**
merges, on its own `0.0.x` version, and carries Connect's two contracts for
Apps inside it. Whether an App fits a Connect is told by those contracts'
versions, in `needs`, never by the SDK's version.

```
src/
├── app-contract/   what both halves of an App share: its calls, `Refused`, where its server answers
├── server/         an App's server: defining it, running it, its files, live changes
├── ui/             an App's UI
│   ├── computers/  its Computers, its server on each, and the title that picks one
│   ├── device/     what the device does for it: kept files, full screen, haptics
│   └── frame/      draws it in the Cloud UI's frame
├── build/          makes the three files, for `connect-app build`
├── fake/           a Connect in the page, to test an App with
└── connect/        the only door to Connect's own contracts
```

## Install

```sh
pnpm add @kestack/connect-sdk effect react react-dom
```

- `effect`: an App's contract is an Effect RPC group, and its handlers Effects.
- `react` and `react-dom`: the App's UI is a React component.

## Exports

### `@kestack/connect-sdk/contract`

| Export              | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `defineAppContract` | Makes an App's RPC group from its calls.                                |
| `Refused`           | The error an App's call fails with, saying why in words for a User.     |
| `APP_PATH`          | Where an App's server answers its contract, under its own address.      |
| `fileUrl`           | The address of one of an App server's files, key included.              |
| `NEEDS`             | The version of each Connect contract this SDK speaks: an App's `needs`. |

### `@kestack/connect-sdk/server`

| Export            | What it does                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `defineAppServer` | Defines an App's server: its contract, its table, the handlers, and the `files` its UI may read.                      |
| `runAppServer`    | Runs a server definition: asks Connect for `Setup`, listens on its port, guards it with the key, and Reports a crash. |
| `AppData`         | The Service that gives a handler the App's data folder.                                                               |
| `changesAfter`    | Reads every row of a table's index changed after a point, page by page.                                               |
| `liveChanges`     | Streams the rows changed after a point, then each change as it happens.                                               |

### `@kestack/connect-sdk/server/node`

| Export               | What it does                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `runAppServerOnNode` | Runs a server definition on Node, with `CONNECT_URL` and `APP_PASS`, its table in SQLite in the data folder. |

### `@kestack/connect-sdk/ui`

| Export                                                                                 | What it does                                                                                                                                                          |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineAppUi`                                                                          | Defines an App's UI: its contract, and the component to draw given the SDK's Layer.                                                                                   |
| `appServer`                                                                            | The App's own server on any Computer, typed by its contract: `ask` it once, `follow` a stream across reconnects, or keep its `rows` in a replica-toolkit Collection.  |
| `AppServers`                                                                           | The Service behind `appServer`, for an Actor's `requires`.                                                                                                            |
| `Computers`                                                                            | The Service with the App's Computers and the one the User chose; `data`, `read`, `eachData`, `readEach` and `choose` are ready for an Actor.                          |
| `shownComputers`                                                                       | The Computers the App should show: the chosen one, or all of them.                                                                                                    |
| `rowsTogether`                                                                         | The rows `readEach` read on every Computer shown, in one list, and whether an empty one means loading, away or nothing there.                                         |
| `hasManyComputers`, `reachableComputers`, `computerForNew`, `awayLine`, `changeFailed` | What every App says and picks the same way: whether rows name their Computer, where something new may go and goes, that none can be reached, and why a change failed. |
| `AppTitle`                                                                             | An App's large title, first in its header, over the Computers it shows; it opens a drawer to pick one, and to read about the App.                                     |
| `Files`                                                                                | The Service that keeps files on this device, forgets them, and opens one to an address to play; `data` and `read` list the kept ones for an Actor.                    |
| `FullScreen`                                                                           | The Service whose `untilBack` hides a phone's tabs while it runs, and ends when the person presses Back or leaves the App's tab.                                      |
| `Haptics`                                                                              | The Service that plays a haptic on the User's device.                                                                                                                 |
| `AppUi`                                                                                | Draws a UI definition on a MessagePort the Cloud UI serves, as Connect's frame and a fake do.                                                                         |

### `@kestack/connect-sdk/ui/browser`

| Export       | What it does                                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `mountAppUi` | Waits for the Cloud UI's handshake in a frame, then draws the UI definition on its port, in the theme the Cloud UI gave the frame. |

### `@kestack/connect-sdk/fake`

| Export        | What it does                                                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fakeConnect` | A Cloud UI and two Computers in the page, each running the App's real server: the Fakes for a FakeWorld and the SDK's Layer, for an App's Scenes and tests. |
| `fakeDisk`    | A Computer's files in memory, read and written, for an App server run in the page.                                                                          |

### `@kestack/connect-sdk/build`

| Export                                    | What it does                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| `buildApp`                                | Builds the App in a folder into `dist/app.json`, `server.mjs` and `ui.mjs`.    |
| `appManifest`                             | Makes `app.json` from the App's `package.json` and the two files it hashes.    |
| `AppPackage`                              | The Schema of the `package.json` fields an App needs, `connect` and `version`. |
| `MANIFEST_FILE`, `SERVER_FILE`, `UI_FILE` | The names of the three files a build writes.                                   |

## Usage

### Write an App's server

A server definition in `src/app-server.ts`, its default export. `handlers` is a
Layer, and `files` turns the path a UI asks for into a file in the data folder.

```ts
export default defineAppServer({
  contract: LibraryContract,
  table: libraryTable,
  handlers: LibraryContract.toLayer(
    Effect.gen(function* () {
      const { folder } = yield* AppData;
      const runtime = yield* Runtime.scoped(Library, {
        layer: downloaderLayer,
        input: { folder },
      });
      return {
        AddVideo: ({ url }) =>
          runtime.root.operations.add({ url }).pipe(Effect.mapError(refused)),
      };
    }),
  ),
  files: (path) => Effect.succeed(path.startsWith('videos/') ? path : null),
});
```

- **Long work runs on Kabuki.** A download, a transcription or an agent's
  session outlives the call that began it, so an Actor should own it: hold a
  Runtime in `handlers`, as above. It starts with the server and stops with it.
  Plain request and answer, as in [Todos](../../apps/todos/README.md), needs
  none.
- A handler may use `AppData`, the table, and Effect's `FileSystem` and `Path`.
- `files` answers with a path inside the data folder, or `null` for none. The
  file is served at `/files/<path>` with ranges and an ETag, as a stream, to
  callers with the key. A path that leaves the data folder, by `..` or by a
  symlink, is never served.

### Write an App's UI

A UI definition in `src/app-ui.tsx`, its default export. The rows of every
Computer stay apart, keyed by `computerId`. From
[Todos](../../apps/todos/README.md):

```ts
const todosServer = appServer(TodosContract);

export const Todos = Replica.collection('todos', {
  ...stdEntity(Todo),
  ...todosServer.rows({
    after: (server, after) => server.TodosAfter({ after }),
    live: (server, after) => server.Todos({ after }),
  }),
});

// a mutation's run
run: ({ computerId, ...todo }) =>
  todosServer.ask(computerId, (server) => server.AddTodo(todo)),

// a Query reads one Computer
export const TodoList = Replica.query('TodoList', {
  requires: { todos: Todos },
  args: Schema.Struct({ computerId: Schema.String }),
  query: ({ computerId }, { todos }) => (q) =>
    q.from({ todo: todos.at({ computerId }) }),
});

// an Actor: in its Shape, then in its build
data: { computers: Computers.data, todos: Computers.eachData(TodoList) },
data: { computers: Computers.read(), todos: Computers.readEach(TodoList) },
ComputerChosen: ({ computerId }) => ({ command: Computers.choose({ computerId }) }),

// its View, first in the header; `about` is from the App's package.json
<AppTitle
  about={{ ...pkg.connect, version: pkg.version }}
  open={state._tag === 'TitleOpen'}
  onOpenChange={(open) => send({ _tag: open ? 'TitleOpened' : 'TitleClosed' })}
  computers={data.computers.value}
  onChoose={(computerId) => send({ _tag: 'ComputerChosen', computerId })}
/>
```

- `Computers.data` is `null` until Connect answers, then
  `{ all: [{ computerId, name, reachable }], chosen }`, where `chosen` is a
  `computerId` or `null` for all. `choose` is remembered for this App.
- `Computers.readEach(query)` reads a Query on every Computer shown:
  `[{ computerId, name, reachable, read }]`, where `read` is its
  `ReplicaResult`. `rowsTogether(value)` makes them one list of
  `{ computer, row }` to sort, with a `status` for an empty one.
- Read one Computer at a time, with `.at({ computerId })`. A Collection's
  `.group(…)` neither opens a Computer never read before nor shows an
  optimistic change.
- Run `fullScreen.untilBack` in the State that opens the title, so a phone's
  tabs make room for its drawer and Back closes it.
- `ask` fails with `Refused` at once when the Computer cannot be reached, and
  when it goes away before it answers.
- `rows` waits while a Computer is away and carries on from where it was. What
  was read stays on the device.
- `Files`, `FullScreen` and `Haptics` are Services, for a Command or a Worker:
  `Effect.flatMap(Files, (files) => files.keep({ computerId, path, title }))`.
  `files.open({ computerId, path })` gives an address for a `<video>` for as
  long as its Scope is open: the kept file's, else the Computer's own.
  `fullScreen.untilBack` hides a phone's tabs while it runs, and ends when the
  person presses Back on their phone or browser: close that screen then. Run
  one for each screen opened over another.
- The page's theme and safe areas are already set: web-platform's parts read
  them.

### Test an App without Connect

```ts
const connect = fakeConnect({
  server: todosServer,
  disk: (computerId) => fakeDisk({ '/data/videos/one.mp4': film }),
});
export const world = FakeWorld.make(connect.fakes, { scenes });
export const layer = replicaLayer.pipe(
  Layer.provideMerge(connect.layer),
  Layer.provideMerge(world.layer),
);

Scene.control('connect', 'GoAway', { computerId: 'ada-mini' });
```

- Two Computers, `ada-macbook` and `ada-mini`, each run the real server with
  data of its own. `GoAway` and `ComeBack` take one away and back,
  `HoldFiles` and `LetFilesGo` hold what is being kept, and `PressBack`
  presses Back.
- Each build of `layer` is the App opened once more on the same device.
- `disk`, for an App with files, is what each Computer holds; the data folder
  is `/data`.
- The Fake's state says what the App asked of Connect: `keptFiles`,
  `fullScreens` and `haptics`.

### Build it

An App keeps `connect` in its `package.json`: `id`, `name`, `icon` and
`description`.

```sh
connect-app build
```

- `server.mjs` is one file with every dependency in it, run by Node 24 with
  `CONNECT_URL` and `APP_PASS`.
- `ui.mjs` is one ES module with its styles and fonts in it, loaded in the
  frame.
- `app.json` holds the `connect` fields, the version, `needs` and the
  sha256 of the two files.
