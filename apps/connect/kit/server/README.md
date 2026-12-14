# @kestack/connect-plugin-server

The Node half of the Plugin kit: a Plugin's server, its tables and Files on the Computer, its checks, and a Plugin served in memory for a test

## Big picture

This is what runs a Plugin's actions on a Computer, under the CLI, and in
memory for a test. It is private: a Plugin author never imports it. They
import it through the published facade's server door,
`@kestack/connect-plugin/server`, which re-exports everything here and
bundles it ([`kit/plugin`](../plugin/README.md)).

It imports only the Plugin contract,
[`@kestack/connect-plugin-contract`](../../contracts/plugin/README.md), from
Connect, never `kit/ui` or another contract, so a Plugin's UI bundle carries
no server code. The words are in [CONTEXT.md](../../CONTEXT.md) (Server
door); why Connect splits this way is
[ADR 0067](../../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md).

## Exports

### `.`

| Export              | What it does                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `Plugin.server`     | Pairs a definition with one typed handler per action, an optional Layer, its `services` and its `checks`. |
| `Plugin.test`       | Runs a Plugin server in memory and gives its client, tools, MCP handler, `checks` and what it wrote.      |
| `Plugin.hasProgram` | A setup check that a program is on the Computer's PATH, or the message to show when it is not.            |
| `Plugin.table`      | Opens one of the Plugin's declared tables, and refuses any other.                                         |
| `Plugin.files`      | The Plugin's Files in its data folder: write, read, list, remove and the url of each.                     |
| `Plugin.status`     | Sets the line of the Plugin's Status.                                                                     |
| `Plugin.apps`       | Gives the address of the one MCP over every Plugin, with a fresh Credential.                              |
| `Plugin.caller`     | Says who called the action being answered.                                                                |
| `Plugin.key`        | Reads a declared Key from `CONNECT_KEY_<NAME>` as a Redacted value, or fails with `KeyMissing`.           |
| `Plugin.models`     | The Computer's Models list, in order; empty when its CLI is too old to say.                               |
| `serve`             | Runs a Plugin server under the CLI; the build's `server.mjs` calls it.                                    |
| `Tables`            | The Service behind `Plugin.table`.                                                                        |
| `Files`             | The Service behind `Plugin.files`.                                                                        |
| `Status`            | The Service behind `Plugin.status`.                                                                       |
| `Apps`              | The Service behind `Plugin.apps`.                                                                         |
| `Caller`            | The Service behind `Plugin.caller`.                                                                       |
| `Models`            | The Service behind `Plugin.models`.                                                                       |
| `AppsAway`          | The error when the one MCP cannot be reached yet, with `why`.                                             |
| `KeyMissing`        | The error when a declared Key was not given, with its `name`.                                             |
| `PluginCannotRun`   | The error a Plugin server fails to start with, its `why` shown as the Plugin's Status.                    |
| `FileFailed`        | The error a File fails with: a path out of `files/`, or a file that is not there.                         |

## Usage

### Test it

The tests live in `src/tests/` and run the kit the way a Plugin does,
through `Plugin.test` and in-memory tables.

```sh
pnpm -F @kestack/connect-plugin-server test
pnpm -F @kestack/connect-plugin-server lint
```

- A package that imports this one outside the `@kestack/source` condition
  reads its `dist/`: build it first with
  `pnpm -F @kestack/connect-plugin-server build`.
- How a Plugin author uses each export, with examples, is in the facade's
  [README](../plugin/README.md).
