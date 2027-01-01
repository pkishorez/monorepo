# @kestack/connect-sdk

Builds an app for Connect: its server, its UI, and the three files Connect runs

## Big picture

An App in Connect has two halves. Its server runs on the User's own Computer,
started by the Connect server, and keeps its data in a folder Connect gives
it. Its UI runs in a sandboxed frame inside the Connect UI, and reaches its
server through the Computer's address. This package is the only part of
Connect an App imports: it says how each half is defined, runs them, and
builds them into the files Connect installs.

The definitions an App writes are free of Node and of the browser's page:
`defineAppServer` names a contract, a std-toolkit table, the handlers and,
when it has any, the files its UI may read; `defineAppUi` names the contract
and the React component to draw, given a Layer with what an App's UI may use.
The `connect-app build` command writes the Node and browser entries around
them.

One App's UI talks to its server on **every** Computer that runs it. The Connect
UI is its host: it says which Computers there are and how to reach each, and
keeps the App's rows and files on the device, so an App opens and shows what it
knows with no Computer reachable. The App never sees an address or a key: it
names a Computer by its `computerId`, and a file by its Computer and its path.

The App's server asks the Connect server for its `Setup` over
[`connect-server/for-app-server`](../../contracts/README.md), with the pass in
`APP_PASS`, and serves with the key it is sent, which is new at every start.
The App's UI asks the Connect UI over
[`connect-ui/for-app-ui`](../../contracts/README.md), on a MessagePort. How an
App goes from here to a Computer is the story in
[docs/apps.md](../../docs/apps.md); what is not done yet is in
[its known gaps](../../docs/apps.md#the-connect-sdk-and-todos).

It is published to npm with the other packages when **Deploy to production**
merges, on its own `0.0.x` version, and carries Connect's two contracts for
Apps inside it. The Connect number an App is built for comes
from those contracts, never from the SDK's version, and every later Connect runs
it.

```
src/
├── app-contract/   what both halves of an App share: its collections, singles and mutations, `Refused`
├── server/         an App's server: defining it, its handlers as calls and as an AI's tools, running it
├── ui/             an App's UI
│   ├── computers/  its Computers, its contract as a replica on each, and the title that picks one
│   ├── device/     what the device does for it: kept files, full screen, haptics
│   └── frame/      draws it in the Connect UI's frame
├── build/          makes the three files, for `connect-app build`
├── fake/           a Connect in the page, to test an App with
└── connect/        the only door to Connect's own contracts
```

## Install

```sh
pnpm add @kestack/connect-sdk effect react react-dom
```

- `effect`: an App's contract is made of Schemas, and its handlers are Effects.
- `react` and `react-dom`: the App's UI is a React component.

## Exports

### `@kestack/connect-sdk/contract`

| Export              | What it does                                                                |
| ------------------- | --------------------------------------------------------------------------- |
| `defineAppContract` | Makes an App's contract from its parts, each under its name.                |
| `collection`        | Rows of one `entity`, which the UI always follows.                          |
| `single`            | One value, asked for once, or followed when `live`.                         |
| `mutation`          | Something the server does; with `changes`, it answers with the changed row. |
| `Refused`           | The error an App's call fails with, saying why in words for a User.         |
| `APP_PATH`          | Where an App's server answers its UI, under its own address.                |
| `TOOLS_PATH`        | Where it answers an AI, over MCP.                                           |
| `fileUrl`           | The address of one of an App server's files, key included.                  |
| `CONNECT`           | The Connect number this SDK builds an App for.                              |

### `@kestack/connect-sdk/cards`

| Export           | What it does                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `defineAppCards` | Defines how an App draws its own cards: its contract, and a component for each collection.  |
| `CardProps`      | What such a component is given: its `rows`, and `change` to run one of the App's mutations. |

### `@kestack/connect-sdk/cards/browser`

| Export          | What it does                                                                         |
| --------------- | ------------------------------------------------------------------------------------ |
| `mountAppCards` | Draws a cards definition in the page of an MCP App, as `connect-app build` calls it. |

### `@kestack/connect-sdk/server`

| Export             | What it does                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `defineAppServer`  | Defines an App's server: its contract, its table, the handlers, and the `files` its UI may read.                      |
| `runAppServer`     | Runs a server definition: asks Connect for `Setup`, listens on its port, guards it with the key, and reports a crash. |
| `AppData`          | The Service that gives a handler the App's data folder.                                                               |
| `appHandlersLayer` | Answers a contract, for the UI and for an AI alike.                                                                   |
| `changesAfter`     | Reads every row of a table's index changed after a point, page by page.                                               |

### `@kestack/connect-sdk/server/node`

| Export               | What it does                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `runAppServerOnNode` | Runs a server definition on Node, with `CONNECT_URL` and `APP_PASS`, its table in SQLite in the data folder. |

### `@kestack/connect-sdk/ui`

| Export                                                                                 | What it does                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `defineAppUi`                                                                          | Defines an App's UI: its contract, and the component to draw given the SDK's Layer.                                                                                                                                                  |
| `appReplica`                                                                           | The App's contract on every Computer, as replica-toolkit definitions: `collection`, `single`, `mutation` and `offlineMutation` by name, and `ask` for a call of your own.                                                            |
| `onComputer`                                                                           | The `group` and `gate` that keep a replica-toolkit definition of your own for each Computer.                                                                                                                                         |
| `AppServers`                                                                           | The Service behind `appReplica`, for an Actor's `requires`.                                                                                                                                                                          |
| `Computers`                                                                            | The Service with the App's Computers and the one the User chose; `data`, `read`, `eachData`, `readEach` and `choose` are ready for an Actor.                                                                                         |
| `shownComputers`                                                                       | The Computers the App should show: the chosen one, or all of them.                                                                                                                                                                   |
| `rowsTogether`                                                                         | The rows `readEach` read on every Computer shown, in one list, and whether an empty one means loading, away or nothing there.                                                                                                        |
| `howSaved`                                                                             | How far the changes of a row are: `saved`, `sending`, `queued` while its Computer is away, or `failed`.                                                                                                                              |
| `hasManyComputers`, `reachableComputers`, `computerForNew`, `awayLine`, `changeFailed` | What every App says and picks the same way: whether rows name their Computer, where something new may go and goes, that none can be reached, and why a change failed.                                                                |
| `AppTitle`                                                                             | An App's large title, first in its header, over the Computers it shows; it opens a drawer to pick one, to read about the App, and to check for updates. For an App built from a folder it shows its builds instead, with **Reload**. |
| `Files`                                                                                | The Service that keeps files on this device, forgets them, and opens one to an address to play; `data` and `read` list the kept ones for an Actor.                                                                                   |
| `Haptics`                                                                              | The Service that plays a haptic on the User's device.                                                                                                                                                                                |
| `Things`                                                                               | The Service that says which thing the address names, as a card, a link, Back or Forward opened it, and is told which one the App shows; `data`, `read`, `show` and `leave` are ready for an Actor.                                   |
| `howIsThing`, `thingLine`                                                              | Whether that thing is there, gone, or away with its Computer, and the sentence that says so.                                                                                                                                         |
| `Updates`                                                                              | The Service that says whether this App has an update, and starts it, or how its builds went and builds it again; `data`, `read`, `check`, `start` and `stop` are ready for an Actor.                                                 |
| `Screen`                                                                               | The Service whose `untilBack` hides a phone's tabs while it runs, and ends when the person presses Back or leaves the App's tab.                                                                                                     |
| `AppUi`                                                                                | Draws a UI definition on a MessagePort the Connect UI serves, as Connect's frame and a fake do.                                                                                                                                      |

### `@kestack/connect-sdk/ui/browser`

| Export       | What it does                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `mountAppUi` | Waits for the Connect UI's handshake in a frame, then draws the UI definition on its port, in the theme the Connect UI gave the frame. |

### `@kestack/connect-sdk/fake`

| Export          | What it does                                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fakeConnect`   | A Connect UI and two Computers in the page, each running the App's real server: the Fakes for a FakeWorld and the SDK's Layer, for an App's tests. |
| `fakeComputers` | Those two Computers, each its `computerId`, `name` and `address`, to name one to `GoAway` or `ComeBack`.                                           |
| `openAppServer` | One App's real server, on its own: `calls` asks it as its UI does, and `askTool` as an AI does.                                                    |
| `fakeDisk`      | A Computer's files in memory, read and written, for an App server run in the page.                                                                 |

### `@kestack/connect-sdk/build`

| Export                                    | What it does                                                                |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| `buildApp`                                | Builds the App in a folder into `dist/app.json`, `server.mjs` and `ui.mjs`. |
| `appManifest`                             | Makes `app.json` from the App's `package.json`.                             |
| `AppPackage`                              | The Schema of `connect`, the `package.json` field an App needs.             |
| `MANIFEST_FILE`, `SERVER_FILE`, `UI_FILE` | The names of the three files a build writes.                                |

## Usage

### Write an App's contract

Everything an App does is written once, as one of three kinds. The SDK makes it
both the calls of the App's UI and the tools of an AI. From
[Todos](../../apps/todos/README.md):

```ts
export const TodosContract = defineAppContract({
  Todos: collection({
    entity: Todo,
    mcp: 'Everything there is to do on this Computer, done or not.',
    card: ({ title, done }) => ({ title, line: done ? 'Done' : null }),
  }),
  AddTodo: mutation({
    input: {
      todoId: Schema.String.pipe(
        Schema.withDecodingDefaultKey(Effect.sync(() => crypto.randomUUID())),
      ),
      title: Schema.String,
    },
    changes: Todo,
    mcp: { does: 'change', description: 'Adds one thing to do.' },
  }),
});
```

- **`mcp` is the switch.** Without it only the UI has it; with it an AI does
  too: `Todos` becomes `list_todos`, a single `Summary` becomes `read_summary`,
  and `AddTodo` becomes `add_todo`. `does: 'delete'` warns the AI's user first.
- **Its description is all an AI knows**, so say what it does, how long it takes,
  and where to look for how it went.
- **`card` puts a collection in the Assistant's chats**, and adds `show_todos`: the AI
  gives ids, and each shows with its `title`, `line` and `picture`, a path your `files`
  answers. It needs `mcp`. Then open the thing it names: see `Things` below. To have them
  changed right in the chat, [draw them yourself](#draw-an-apps-own-cards).
- What makes a good contract is in
  [docs/apps.md](../../docs/apps.md#3-what-an-app-can-do).

### Draw an App's own cards

`src/app-cards.tsx`, when an App has one, is the default export of what its cards look like:
one component for each collection with a `card`.

```tsx
import { defineAppCards } from '@kestack/connect-sdk/cards';
import { TodosContract } from './contract.ts';

export default defineAppCards({
  contract: TodosContract,
  cards: {
    Todos: ({ rows, change }) =>
      rows.map(({ todoId, title, done }) => (
        <button
          key={todoId}
          onClick={() => change('UpdateTodo', { todoId, done: !done })}
        >
          {done ? '✓ ' : ''}
          {title}
        </button>
      )),
  },
});
```

- **A card is a function of its `rows`.** Keep nothing else in it: no fetch, no storage, no
  address. It has 16px at its sides and none at its top.
- **`change` runs a mutation that has an `mcp`.** The rows show it at once, and go back, with
  the reason under them, when the App did not do it.
- `connect-app build` puts the page inside `server.mjs`, so an App stays three files. It is
  an MCP App: Connect draws it, and so does any AI's chat that draws those.

### Write an App's server

A server definition in `src/app-server.ts`, its default export. `handlers` is a
Layer, and `files` turns the path a UI asks for into a file in the data folder.

```ts
export default defineAppServer({
  contract: LibraryContract,
  table: libraryTable,
  handlers: appHandlersLayer(
    LibraryContract,
    Effect.gen(function* () {
      const { root } = yield* Runtime.scoped(Library, {
        layer: downloaderLayer,
      });
      return {
        Videos: {
          page: (after) =>
            videos
              .query('byUpdate', {
                pk,
                '>': after === null ? null : { _u: after },
              })
              .pipe(Effect.mapError(refused)),
          notices: videos.subscribe(pk),
        },
        AddVideo: ({ link }) =>
          root.operations.add({ link }).pipe(Effect.mapError(refused)),
      };
    }),
  ),
  files: (path) => Effect.succeed(path.startsWith('videos/') ? path : null),
});
```

- **A collection is answered with a page and its notices**: the rows changed
  after a point, and a stream that says when to read again. The SDK does the rest.
- **A handler never knows who asks**, the UI or an AI. So it checks what the
  screen checks, such as a title left empty, and refuses in words for a person.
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
const app = appReplica(TodosContract);
const Todos = app.collection('Todos');

// a Query of every row on one Computer
export const TodoList = Todos.all;

export const AddTodo = app.mutation('AddTodo', {
  changes: Todos,
  // on the screen at once, put right by the server's answer
  optimistic: ({ todoId, title }, todos) =>
    todos.insert({ todoId, title, list: INBOX, done: false }),
});

export const replicaLayer = Todos.layer;

// an Actor: in its Shape, then in its build
data: {
  computers: Computers.data,
  release: Updates.data,
  todos: Computers.eachData(TodoList),
},
data: {
  computers: Computers.read(),
  release: Updates.read(),
  todos: Computers.readEach(TodoList),
},
ComputerChosen: ({ computerId }) => ({ command: Computers.choose({ computerId }) }),
CheckAsked: () => ({ command: Updates.check({}) }),
UpdateAsked: () => ({ command: Updates.start({}) }),
StopAsked: () => ({ command: Updates.stop({}) }),

// its View, first in the header; `about` is from the App's package.json
<AppTitle
  about={pkg.connect}
  open={state._tag === 'TitleOpen'}
  onOpenChange={(open) => send({ _tag: open ? 'TitleOpened' : 'TitleClosed' })}
  computers={data.computers.value}
  onChoose={(computerId) => send({ _tag: 'ComputerChosen', computerId })}
  release={data.release.value}
  onCheck={() => send({ _tag: 'CheckAsked' })}
  onUpdate={() => send({ _tag: 'UpdateAsked' })}
  onStop={() => send({ _tag: 'StopAsked' })}
/>
```

- `Computers.data` is `null` until Connect answers, then
  `{ all: [{ computerId, name, reachable }], chosen }`, where `chosen` is a
  `computerId` or `null` for all. `choose` is remembered for this App.
- `Updates.data` says how this App stands: `releasedAt`, the `update` that
  waits, `null` for none, and how the last `check` went. The About of
  `AppTitle` always shows it, with **Check for updates** or **Update**, and an
  update is said under the title too. An update moves this App
  alone. Added from a folder, the App has `local` there too: how its builds went.
  `start` then builds it again, and `stop`, for `onStop`, stops that.
- `Computers.readEach(query)` reads a Query on every Computer shown:
  `[{ computerId, name, reachable, read }]`, where `read` is its
  `ReplicaResult`. `rowsTogether(value)` makes them one list of
  `{ computer, row }` to sort, with a `status` for an empty one.
- Read one Computer at a time, with `.at({ computerId })`. A Collection's
  `.group(…)` neither opens a Computer never read before nor shows an
  optimistic change.
- Run `screen.untilBack` in the State that opens the title, so a phone's
  tabs make room for its drawer and Back closes it.
- Rows are kept on the device, follow the server as they change, and carry on
  from the last one seen when a Computer comes back. `app.single('Notes')` is
  one value, followed when the contract says `live`; `staleTime` and `persist`
  are replica-toolkit's.
- A call, or a `mutation`, fails with `Refused` at once when the Computer cannot be reached, and
  when it goes away before it answers. An `offlineMutation` waits for it:
  [Change things while a Computer is away](#change-things-while-a-computer-is-away).
- An App with a `card` has `thing: Things.data`, read with `Things.read()`: the
  `{ collection, id, computerId }` the address names, or `null`. Show it, say
  `thingLine(howIsThing(…), 'todo', thing, computers)` when there is one, and run
  `Things.leave({})` when the person closes or deletes it, as a notice
  would else say that it is gone. They stay in the App. An App that shows
  another Computer switches to its one.
- An App that opens a thing on a screen of its own runs `Things.show(thing)` when
  the person opens it, so the page's address names it: a link or a reload opens
  it, and Back closes it. When `thing` changes, open or close that screen, and run neither.
- `Files`, `Haptics` and `Screen` are Services, for a Command or a Worker:
  `Effect.flatMap(Files, (files) => files.keep({ computerId, path, title }))`.
  `files.open({ computerId, path })` gives an address for a `<video>` for as
  long as its Scope is open: the kept file's, else the Computer's own.
  `screen.untilBack` hides a phone's tabs while it runs, and ends when the
  person presses Back on their phone or browser: close that screen then.
  Interrupt it to let go sooner, as a Worker does when its State or `while`
  ends. Run one for each screen opened over another.
- The page's theme, safe areas and `GestureProvider` are already set:
  web-platform's parts read them. What a person feels is set too: each press,
  change, swipe and toast is played on their device, unless they turned
  **Haptics** off in Connect. An App makes no sound.
  `Haptics` plays one when no part says it, such as at each step of a drag:
  `haptics.play('light')`, `firm`, `success`, `warning` or `error`, or a list
  of taps, each with `at` in milliseconds, `strength` and `crispness`.

### Change things while a Computer is away

Every App does this the same way, so a person learns it once:

| The change           | What its row shows                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| on its way           | It is changed at once, and dimmed.                                                                |
| its Computer is away | It stays dimmed and says “In queue”. It is sent, in order, as soon as the Computer is back.       |
| saved                | It lights up, and a check lands for a moment.                                                     |
| refused              | An ⓘ on the right. It opens what was tried and why it failed, with **Discard** and **Try again**. |

The list is the same with and without a network: no banner, and no second list
of what waits. From [Todos](../../apps/todos/README.md):

```tsx
// each change, made with offlineMutation in place of mutation
export const AddTodo = app.offlineMutation('AddTodo', {
  changes: Todos,
  optimistic: ({ todoId, title }, todos) =>
    todos.insert({ todoId, title, list: INBOX, done: false }),
});

const CHANGES = [AddTodo, UpdateTodo, DeleteTodo] as const;

// what is not saved yet: an Actor reads it with TodoChanges.read()
export const TodoChanges = Replica.transactions(CHANGES);

// once in the App, or nothing is sent
export const replicaLayer = Replica.outbox(CHANGES).pipe(
  Layer.provideMerge(Todos.layer),
);

// in the View, for each row, with the changes whose args name it
const saving = howSaved(changes, computer);

<ListText>
  <ListTitle className={savingClass(saving)}>{row.title}</ListTitle>
</ListText>
<Saving status={saving} why={`Why “${row.title}” is not saved`} onWhy={…} />

// once in the View; its buttons run TodoChanges.dismiss(id) and TodoChanges.retry(id)
<NotSaved change={…} onClose={…} onDiscard={…} onRetry={…} />
```

`Saving`, `savingClass` and `NotSaved` are in
`@kestack/web-platform/ui/blocks/saving`.

- **Use it for a small change to one thing**: add, edit, tick, move, delete.
- **Keep `mutation` or `ask` for what needs its answer now**: a search, a
  download, an import, a payment, anything that is wrong to do hours later.
  Say that it needs the Computer.
- **Make the id in the UI**, with `crypto.randomUUID()`, and give the time as an
  argument. Later changes then name the same thing before the server has seen it.
- **The server may get a change twice**, as its answer can be lost on the way.
  Adding what is there already answers what is there, and is not an error.
- **`optimistic` may run again** over a row that has the change. Set values;
  never count up or append without looking.
- **Send only what changed.** A change that waited lands on what the thing is
  by then, and the last one to arrive wins.
- **`run` succeeds once the change is kept on the device**, not once it is
  sent. It fails only when the device cannot keep it: then give the words back.
- **Do not change what an input means, or make a new field of it required.** A
  change that waits is never upgraded. One the new version cannot read is not
  sent.
- **A refused add has no row.** Draw one from the arguments of its change, so
  that there is something to press.
- **Test it in one flow**: take the Computer away, add, change and delete, bring
  it back, and see all of it saved. Add one more flow for a change that is
  refused.

### Test an App without Connect

```ts
const connect = fakeConnect({
  server: todosServer,
  disk: (computerId) => fakeDisk({ '/data/videos/one.mp4': film }),
});
export const world = FakeWorld.make(connect.fakes);
export const layer = replicaLayer.pipe(
  Layer.provideMerge(connect.layer),
  Layer.provideMerge(world.layer),
);

world.control('connect', 'GoAway', { computerId: 'ada-mini' });
```

- Two Computers, `ada-macbook` and `ada-mini`, each run the real server with
  data of its own. `GoAway` and `ComeBack` take one away and back,
  `HoldFiles` and `LetFilesGo` hold what is being kept, `PressBack` presses Back,
  `OpenThing` opens a thing as a card or a link does, and `LeaveThing` leaves it as
  Back does.
- Each build of `layer` is the App opened once more on the same device.
- For the handlers alone, `openAppServer(todosServer)` gives `calls` and
  `askTool('add_todo', { title: 'Buy milk' })`.
- `disk`, for an App with files, is what each Computer holds; the data folder
  is `/data`.
- The Fake's state says what the App asked of Connect: `keptFiles`,
  `fullScreens` and `haptics`.

### Build it

An App keeps `connect` in its `package.json`: `id`, `name`, `icon` and
`description`. In Connect, **Add a Local App** and **From a folder** build it on your own Computer
and run it, with nothing published. An App built another way than below says how, in
`local`; the rest is in
[docs/apps.md](../../docs/apps.md#9-an-app-from-a-folder).

```sh
connect-app build
```

- `server.mjs` is one file with every dependency in it, run by Node 24 with
  `CONNECT_URL` and `APP_PASS`.
- `ui.mjs` is one ES module with its styles and fonts in it, loaded in the
  frame.
- `app.json` holds the `connect` fields and the Connect number it was built for.
- A build that fails leaves the last three files as they were.
- It always runs the SDK's `dist/`, in this monorepo too, so an official App is
  built just as one made outside. After a change to the SDK or a package it
  uses, run `pnpm -F "@kestack/connect-sdk..." build` before building an App or
  running the SDK's tests, which build an App outside the monorepo.
