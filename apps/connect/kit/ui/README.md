# @kestack/connect-plugin-ui

The browser half of the Plugin kit: a Plugin's page inside a Hub frame, its Replicas on the device, and the one line to the world, the Host

## Big picture

This is what draws a Plugin's page: its Page around the App, its Replicas
on the device, and its `Host` client. The page runs only inside a Frame the
Hub mounts and talks only to its Host over `HostRpc`; it fetches nothing
itself. On the web the Frame is sandboxed and keeps nothing across a reload
(Storage mode `ephemeral`); in the native Shell it is an installed page that
keeps its Replicas in SQLite on OPFS (`persistent`).

It is private: a Plugin author never imports it. They import it through the
published facade's UI door, `@kestack/connect-plugin/ui`, which re-exports
`.` ([`kit/plugin`](../plugin/README.md)). It has no build of its own: its
`exports` point at `src/`, and the facade's build bundles it.

It imports from Connect only the Plugin contract,
[`@kestack/connect-plugin-contract`](../../contracts/plugin/README.md), and
the Host contract,
[`@kestack/connect-host-contract`](../../contracts/host/README.md); never
the Cloud contract or `kit/server`. The words are in
[CONTEXT.md](../../CONTEXT.md) (UI door, Frame, Host, Storage mode); why is
[ADR 0067](../../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md).
`Watch` has its own notes in [docs/watch.md](docs/watch.md).

## Exports

### `.`

| Export            | What it does                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `Plugin.ui`       | Makes the Plugin's page from its root View: the kit's Page around the App, once per account.    |
| `Plugin.client`   | Calls the Plugin on one Computer with `.on(computer)`, through the Host.                        |
| `Plugin.replica`  | Declares the Plugin's Replica from its whole-list streams, one Instance per Computer.           |
| `Plugin.mutation` | Turns one action into an optimistic write on one Computer's Instance.                           |
| `Plugin.Connect`  | The kit's own Replica: the Computers the last fresh Session listed, and the one last picked.    |
| `Plugin.One`      | The Props of an App that shows one Computer.                                                    |
| `Plugin.All`      | The Props of an App that shows every Computer together.                                         |
| `Plugin.layer`    | The Layer `Plugin.ui` gives an App, in memory, for tests and Stories.                           |
| `Card`            | `Card.for` draws the body of the Card the Chat shows before a `warning` or `danger` mutation.   |
| `Place`           | The Schema of one Computer in an App's Props.                                                   |
| `PageShell`       | The layout of an App inside its Page.                                                           |
| `PageStack`       | An App's pages, each over the one before it.                                                    |
| `Watch`           | Web Platform's Watch in the Hub: a video's page that shrinks into a mini player.                |
| `NotSaved`        | One red line for a change a Computer did not take, with Try again.                              |
| `Immersive`       | A view over the page with the whole screen, the Hub's tab bar slid away.                        |
| `useImmersive`    | Asks the Hub to slide its tab bar away while `wanted` is true.                                  |
| `Link`            | An `<a>` that asks the Hub to open its `href` outside the page.                                 |
| `useSaveFile`     | Hands a file the page made to the Hub: a download on the web, the share sheet in the phone app. |
| `FileImage`       | An `<img>` of one of the Plugin's Files, by the link the Host gives.                            |
| `Host`            | The Service for everything the Hub gives the page over `HostRpc`.                               |
| `HostContext`     | The React context holding the page's `Host`.                                                    |
| `useHost`         | Gives the page's `Host` in a React component, or `null` outside one.                            |
| `fakeHost`        | A `Host` for tests and Stories that records what it was asked.                                  |
| `Transport`       | The Service the UI reaches its Computers through: Sessions, Reach, calls, streams and `reload`. |
| `Transports.host` | The `Transport` over the Host; `Plugin.ui` uses it.                                             |
| `Transports.fake` | A `Transport` over the protocols and Computers a test or Story gives.                           |
| `Computer`        | The Schema of one Computer.                                                                     |
| `Session`         | The Schema of what the Host says of the account: the Active Account and its Computers.          |
| `Reach`           | The Schema of whether this page reaches its Computers.                                          |
| `Account`         | The Service holding the account the App is mounted for.                                         |
| `Files`           | The Service where the App keeps a Computer's Files on this device.                              |
| `KeptFile`        | The Schema of one kept file: `Keeping`, `Kept` or `Failed`.                                     |
| `KeepFailed`      | The error when a file could not be kept on this device, with `why`.                             |
| `fakeConnect`     | Computers, their Status and the network as a Fake's state and Controls, for an App's Stories.   |

### `./testing`

For the kit's own tests, the facade's and `dev`'s seams; never for a Plugin.

| Export                                                  | What it does                                                                          |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `allStories`, `oneStories`                              | The Page's Stories for an App that shows every Computer or one.                       |
| `fakeHere`                                              | A fake of the device the page runs on.                                                |
| `fakeAgent`, `fakeHost`                                 | A fake Chat agent, and a fake `Host`.                                                 |
| `hostOver`                                              | The real `Host` over a given port, as a Frame gets it.                                |
| `kitLayer`                                              | The kit's Layer from a given account, Replicas, device and Host.                      |
| `deviceFor`, `deviceHere`, `memoryDevice`, `poolDevice` | Where the page keeps its Offline copy: by Storage mode, OPFS, memory or a given pool. |
| `keepComputers`                                         | Keeps only the given Computers' Offline copy for an account.                          |
| `Computers`, `Picked`, `pick`, `pickedOf`, `lastSeenOf` | The kit's Replica rows for Computers and the one picked, and reading them.            |
| `labelOf`, `rowsOf`                                     | How a Card with no body lists an input's fields.                                      |
| `exampleOf`                                             | A mutation's example input, or one made up from its schema, for the fake agent.       |
| `accountBytes`, `usageBytes`                            | What the About tab counts of the Offline copy, per account and in all.                |
| `placeOf`                                               | Where in the Offline copy's tree a Store's name puts it.                              |

## Usage

### Test it

Tests live in `src/tests/`, Stories beside each Actor. The kit's Host client
is tested against the Host contract here; the Hub on the other side is the
`hub-kit` seam in `dev`.

```sh
pnpm -F @kestack/connect-plugin-ui test
pnpm -F @kestack/connect-plugin-ui lint
```

- There is nothing to build: a change here reaches a Plugin when the facade,
  `@kestack/connect-plugin`, is built or read from source.
- How a Plugin author uses each export, with examples, is in the facade's
  [README](../plugin/README.md).
