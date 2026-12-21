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
`defineAppServer` names a contract, a std-toolkit table and the handlers;
`defineAppUi` names the contract and the React component to draw, given a
Layer with a typed client of the App's server, its live connection, haptics
and replica-toolkit storage. The `connect-app build` command writes the Node
and browser entries around them.

The App's server asks the Connect server for its `Setup` over
[`connect-server/for-app-server`](../contracts/README.md), with the pass in
`APP_PASS`, and is sent a new key whenever Connect makes one: the server
refuses the old key from then on, without a restart. The App's UI asks the
Connect UI for its server's address over
[`connect-ui/for-app-ui`](../contracts/README.md), on a MessagePort, and
reconnects whenever it changes. How an App goes from here to a Computer is
the story in [docs/apps.md](../docs/apps.md); what is not done yet is in
[its known gaps](../docs/apps.md#the-connect-sdk-and-todos).

It is published to npm with the other packages when **Deploy to production**
merges, on its own `0.0.x` version, and carries Connect's two contracts for
Apps inside it. Whether an App fits a Connect is told by those contracts'
versions, in `needs`, never by the SDK's version.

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
| `NEEDS`             | The version of each Connect contract this SDK speaks: an App's `needs`. |

### `@kestack/connect-sdk/server`

| Export            | What it does                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `defineAppServer` | Defines an App's server: its contract, its table, and the handlers.                                                   |
| `runAppServer`    | Runs a server definition: asks Connect for `Setup`, listens on its port, guards it with the key, and Reports a crash. |
| `AppData`         | The Service that gives a handler the App's data folder.                                                               |
| `changesAfter`    | Reads every row of a table's index changed after a point, page by page.                                               |
| `liveChanges`     | Streams the rows changed after a point, then each change as it happens.                                               |

### `@kestack/connect-sdk/server/node`

| Export               | What it does                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `runAppServerOnNode` | Runs a server definition on Node, with `CONNECT_URL` and `APP_PASS`, its table in SQLite in the data folder. |

### `@kestack/connect-sdk/ui`

| Export           | What it does                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineAppUi`    | Defines an App's UI: its contract, and the component to draw given the SDK's Layer.                                                                                        |
| `AppUi`          | Draws a UI definition on a MessagePort the Connect UI serves, as Connect's frame and a fake do; `sockets` opens its server's WebSocket some other way, as a fake net does. |
| `Haptics`        | The Service that plays a haptic on the User's device through the Connect UI.                                                                                               |
| `keepSubscribed` | Keeps a subscription to the App's server going across reconnects, from where it last was.                                                                                  |

### `@kestack/connect-sdk/ui/browser`

| Export       | What it does                                                                               |
| ------------ | ------------------------------------------------------------------------------------------ |
| `mountAppUi` | Waits for the Connect UI's handshake in a frame, then draws the UI definition on its port. |

### `@kestack/connect-sdk/build`

| Export                                    | What it does                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| `buildApp`                                | Builds the App in a folder into `dist/app.json`, `server.mjs` and `ui.mjs`.    |
| `appManifest`                             | Makes `app.json` from the App's `package.json` and the two files it hashes.    |
| `AppPackage`                              | The Schema of the `package.json` fields an App needs, `connect` and `version`. |
| `MANIFEST_FILE`, `SERVER_FILE`, `UI_FILE` | The names of the three files a build writes.                                   |

## Usage

### Write an App

An App keeps `connect` in its `package.json` (`id`, `name`, `icon`,
`description`), a server definition in `src/app-server.ts` and a UI
definition in `src/app-ui.tsx`, each its default export. From
[Todos](../apps/todos/README.md):

```ts
export const todosServer = defineAppServer({
  contract: TodosContract,
  table: todosTable,
  handlers: handlersForTodosUi,
});

export default defineAppUi({
  contract: TodosContract,
  app: (sdk) =>
    View.app(AppView, {
      layer: replicaLayer.pipe(
        Layer.provideMerge(todosServerLayer),
        Layer.provideMerge(sdk),
      ),
      input: () => ({}),
      name: 'Todos',
    }),
});
```

- `sdk` provides `RpcClient.Protocol` to the App's server, so
  `RpcClient.make(contract)` gives a typed client that reconnects on a new
  address or key.
- `keepSubscribed` around a stream call keeps a replica-toolkit Collection
  live across those reconnects.

### Build it

```sh
connect-app build
```

- `server.mjs` is one file with every dependency in it, run by Node 24 with
  `CONNECT_URL` and `APP_PASS`.
- `ui.mjs` is one ES module with its styles and fonts in it, loaded in the
  frame.
- `app.json` holds the `connect` fields, the version, `needs` and the
  sha256 of the two files.
