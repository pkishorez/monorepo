# @kestack/connect-plugin-contract

What a Connect Plugin is: its definition and actions, its built Package, the names and statuses every part of Connect shares, and how the CLI runs its server

## Big picture

Every part of Connect agrees on what a Plugin is: the CLI runs it, Cloud
lists it, the Hub frames its UI and the kit builds it. This package is that
one agreement, so it imports nothing else of Connect and no React. The Cloud
wire ([`@kestack/connect-cloud-contract`](../cloud/README.md)) and the Host
wire ([`@kestack/connect-host-contract`](../host/README.md)) build on it and
never on each other ([ADR 0067](../../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).

It has four doors. `.` is `Plugin.define` and `Action.*`, which the published
kit re-exports as its own `.`. `./package` is `plugin.json`, `tables.json` and
reading a built Plugin ([ADRs 0042, 0044](../../docs/adr/)). `./shared` is the
names, Statuses, Permissions, Models, Keys and Chat values the other contracts
carry. `./server` is the line between the CLI and a Plugin server it runs: the
variables it is given and the Host API it calls back.

Everything here is additive only: an older CLI must still read it
([AGENTS.md](../../AGENTS.md)). The words are in [CONTEXT.md](../../CONTEXT.md).

## Install

Private to this monorepo: add `"@kestack/connect-plugin-contract": "workspace:*"`.

- `effect`: every value is an Effect Schema, RPC group or Toolkit.
- `@kestack/std-toolkit`: `tables.json` holds its table snapshots.

## Exports

### `@kestack/connect-plugin-contract`

| Export            | What it does                                                                         |
| ----------------- | ------------------------------------------------------------------------------------ |
| `Plugin.define`   | Declares a Plugin, its tables, actions and asks, deriving its RPC group and Toolkit. |
| `Action.query`    | Declares an action that reads, safe, for RPC, MCP or both.                           |
| `Action.mutation` | Declares an action that changes something, with its Risk.                            |
| `Action.stream`   | Declares a stream, RPC only.                                                         |

### `@kestack/connect-plugin-contract/package`

| Export              | What it does                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `PluginPackage`     | The Schema of `plugin.json`: name, about, MCP, `contracts`, `reach`, `runs`, each file's sha256. |
| `PluginPackageJson` | `PluginPackage` read from and written to JSON text.                                              |
| `PackageTool`       | The Schema of one MCP tool `plugin.json` lists.                                                  |
| `PackageFile`       | The Schema of the file names a built Plugin may ship.                                            |
| `PackageFileName`   | The Schema of the files a built Plugin may be asked for: `plugin.json` and the files it names.   |
| `PackageFiles`      | The Schema of `plugin.json`'s `files`.                                                           |
| `PACKAGE_FILE`      | `plugin.json`.                                                                                   |
| `SERVER_FILE`       | `server.mjs`.                                                                                    |
| `UI_FILE`           | `ui.mjs`.                                                                                        |
| `UI_CSS_FILE`       | `ui.css`.                                                                                        |
| `ICON_FILE`         | `icon.svg`.                                                                                      |
| `TABLES_FILE`       | `tables.json`.                                                                                   |
| `contentTypeOf`     | The content type a Package file is served with.                                                  |
| `packageHash`       | The sha256 in hex of some bytes.                                                                 |
| `sha256`            | The same, by its plain name.                                                                     |
| `contentHash`       | One sha256 over a set of files and their paths.                                                  |
| `readPackage`       | Reads `plugin.json`'s bytes, failing with `PackageInvalid`.                                      |
| `loadPackage`       | Reads a built Plugin file by file, checking each against `plugin.json`.                          |
| `filesOf`           | The files a `plugin.json` names, with their sha256.                                              |
| `verify`            | Checks bytes against a sha256.                                                                   |
| `PackageInvalid`    | The error for a built Plugin that does not check out.                                            |
| `readTables`        | Reads `tables.json` into std-toolkit table snapshots, failing with `TablesUnreadable`.           |
| `tableBreaks`       | How a Version's `tables.json` would break the tables kept from earlier Versions, one line each.  |
| `TablesUnreadable`  | The error for a `tables.json` that is not a list of table snapshots.                             |
| `releaseTag`        | The GitHub release tag of a Plugin's version: `<plugin>@<version>`.                              |
| `releaseAsset`      | The asset that release carries: `<plugin>-<version>.tgz`.                                        |
| `versionOfTag`      | The semver a tag gives for a Plugin, or `null`.                                                  |
| `localVersion`      | The version of a local folder's build: `local-` and 12 digits of its hash.                       |
| `LOCAL_PREFIX`      | `local-`.                                                                                        |

### `@kestack/connect-plugin-contract/shared`

| Export                                                         | What it does                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `PluginName`, `isPluginName`                                   | A Plugin's name, and whether a name may be one (never `connect`, never `--`).  |
| `PluginHash`, `PluginUses`, `Reach`, `Runner`                  | A sha256, the Plugins a page may reach, `reach: 'all'`, and process or docker. |
| `ComputerKind`                                                 | What a Computer is: mac, linux or windows.                                     |
| `Caller`                                                       | Who calls a Plugin: You, a Plugin, the Bot, or a Chat on its Target.           |
| `PluginStatus`, `Statuses`, `StatusKind`, `Detail`             | Where a Plugin is, every Plugin's Status, a line's kind and a line.            |
| `statusOf`, `statusLine`, `statusTone`                         | One Plugin's Status, the words it is said in, and the dot it is drawn with.    |
| `ReportedPlugin`                                               | What a Computer reports of one Plugin.                                         |
| `Permissions`, `OfficialApp`                                   | What a Plugin asks to use, and an official App as the Hub lists it.            |
| `PluginSource`, `parseSource`, `sourceText`                    | Where a Plugin comes from, read from text and written back.                    |
| `nameOfSource`, `SourceInvalid`                                | The name a Source gives, and the error for text that is no Source.             |
| `LOCAL_NAME`, `isLocalName`, `NotLocalName`                    | `local-`, the names of the User's own Apps, and the error for one without it.  |
| `SemVer`, `olderThan`                                          | A version, and whether it is older than another.                               |
| `FilePath`, `isFilePath`, `encodedPath`                        | A path under a Plugin's Files, and that path for a URL.                        |
| `LinkAsked`, `LinkGiven`                                       | A link asked for one of a Plugin's Files, and the link given.                  |
| `Provider`, `Effort`, `ModelChoice`, `ModelInfo`               | An agent, how hard it thinks, and a Model chosen or offered.                   |
| `sameModel`, `SignedIn`, `ProviderFound`, `ProviderState`      | Whether two Models are one, and what a Computer knows of each agent.           |
| `KeyName`, `KeyInfo`, `KeyChecked`, `keyEnv`, `KEY_ENV_PREFIX` | A Key's name, what is shown of it, and the variable it is given in.            |
| `Risk`, `HeldRisk`, `isHeld`, `RISK_META`, `riskOfHints`       | How risky an action is, which ones a Chat holds, and the Risk of MCP hints.    |
| `ChatId`, `ApprovalId`, `ChatText`, `ChatStatus`               | A Chat, an Approval, what is said, and where a Chat is.                        |
| `ChatInfo`, `ChatEvent`, `Tokens`, `ToolInput`                 | One Chat, each event its screen draws, its tokens, and a tool's input.         |
| `Attention`, `AttentionWhy`, `ChoicesComputer`, `Notes`        | A Chat waiting, the Models each Computer offers, and a Plugin's notes.         |
| `chatLink`, `readChatLink`, `CHAT_QUERY`                       | A Chat's link, `<computer>:<chat>`, read back, and the query that opens it.    |
| `SKILL_FILE`, `LEARNINGS_FILE`                                 | `skill.md` and `learnings.md`.                                                 |
| `HUB_ORIGINS_ON_PHONE`, `isHubOnPhone`                         | The Hub's origins inside Connect's apps, which Cloud answers too.              |
| `HUB_PAGE`, `HUB_BUNDLE_PATH`                                  | The Hub's name as a Local page, and where Cloud serves its Bundle.             |

### `@kestack/connect-plugin-contract/server`

| Export                         | What it does                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `PluginEnv`                    | The variables a Plugin server is given, `PLUGIN_COMPUTER` and `CONNECT_CREDENTIAL` among them.  |
| `TOKEN_HEADER`                 | `connect-token`, the header every call to a Plugin server carries.                              |
| `RPC_PATH`, `MCP_PATH`         | Where a Plugin server serves its RPC and its MCP.                                               |
| `DESCRIBE_FLAG`, `CHECKS_FLAG` | The flags that make a Plugin server describe itself, or run its checks, and exit.               |
| `ChecksFailed`                 | What a checks run prints: every failure, none when all passed.                                  |
| `sameSecret`                   | Compares two secrets in constant time.                                                          |
| `HostApi`, `HOST_PATH`         | The RPC group a Plugin server calls on its CLI, `SetStatus`, `Credential`, `Models`, and where. |
| `HostStatus`, `UnknownToken`   | What a Plugin server says of itself, and the error for a token no Plugin holds.                 |

## Usage

### Define a Plugin

```ts
import { Schema } from 'effect';
import { Action, Plugin } from '@kestack/connect-plugin-contract';

export const NotesPlugin = Plugin.define({
  name: 'notes',
  title: 'Notes',
  about: 'Notes kept on each Computer.',
  actions: [
    Action.mutation('add_note', {
      about: 'Adds a note.',
      input: { text: Schema.String },
      output: Schema.String,
      risk: 'safe',
    }),
    Action.stream('ticks', { output: Schema.Number }),
  ],
});
```

- `NotesPlugin.rpc` serves every `rpc` and `both` action and every stream.
- `NotesPlugin.toolkit` offers every `mcp` and `both` action to agents.

### Check a new Version's tables against the old

```ts
import { tableBreaks } from '@kestack/connect-plugin-contract/package';

const breaks = yield * tableBreaks([earlierTablesJson], newTablesJson);
```

- Each line names a table and how the new Version would break it; none means
  the CLI may switch.
