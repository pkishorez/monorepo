# @kestack/connect-protocol

What Connect's CLI and Cloud say to each other: the Heartbeat, the signed forward and who may call it, and the shape of a built Plugin and where it is published

## Big picture

Connect is three boxes joined by three lines
([ADR 0041](../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)).
The CLI ([`@kestack/connect`](../cli/README.md)) and Cloud
([`@kestack/connect-cloud`](../cloud/README.md)) never import each other.
Everything both sides of a line must agree on lives here, so each line has
one copy: the Heartbeat a Computer sends Cloud, the forward Cloud sends a
Computer, and the built Plugin both of them read.

It has six doors. `./heartbeat` is the Heartbeat's RPC contract, its
frozen schema versions and each Plugin's Status. `./forward` is the Plugin
door's hosts, its own routes and the Plans it hands a Plugin UI, the signature on every forward, and `mayCall`, the one
function that decides who may call a Plugin
([ADR 0043](../docs/adr/0043-access-you-a-plugin-bot.md)). `./package` is
`plugin.json`, `tables.json`, reading a built Plugin, and a Plugin's source:
a GitHub address or a local folder
([ADR 0044](../docs/adr/0044-plugins-are-published-as-github-releases.md)).
`./hub` is the Hub's calls on Cloud, which the Hub and the CLI share.
`./frame` is what the Hub and a page it frames say to each other. `./live` is
the Live line a Computer tells its changes on, and how a page follows it
([ADR 0058](../docs/adr/0058-a-page-hears-a-computer-on-a-live-line-instead-of-asking.md)).

It imports nothing else of Connect; the kit
([`@kestack/connect-plugin`](../plugin/README.md)) builds on it and
re-exports what a Plugin needs. Everything here is additive only: an older
CLI must still understand it ([AGENTS.md](../AGENTS.md)). The words are in
[../CONTEXT.md](../CONTEXT.md).

## Install

```sh
pnpm add @kestack/connect-protocol effect
```

- `effect`: every contract is an Effect Schema or RPC group.

## Exports

### `@kestack/connect-protocol/heartbeat`

| Export              | What it does                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `HeartbeatApi`      | The Heartbeat's RPC group, signed in: `Report` and `Remove`.                                                    |
| `Report`            | The ESchema of what a Computer reports: v8 adds its kind and each Plugin's `ReportedPlugin`.                    |
| `ReportedPlugin`    | The Schema of one Plugin reported: its Release, title, reach, Status and why a newer one waits.                 |
| `ComputerKind`      | The Schema of what a Computer is: mac, linux or windows.                                                        |
| `Answer`            | The ESchema of Cloud's answer: v6 is the Plugins this Computer runs, each a `PluginRun`.                        |
| `PluginRun`         | The Schema of one Plugin to run: its Source, whether it is on and runs, its Runner, Credential.                 |
| `AuthInfo`          | The ESchema of where the CLI signs in.                                                                          |
| `Address`           | The Schema of a Tunnel URL.                                                                                     |
| `Runner`            | The Schema of how a Plugin runs: process or docker.                                                             |
| `Plugin`            | The Schema of one Plugin the Answer says to run.                                                                |
| `Version`           | The Schema of the Version that Plugin runs.                                                                     |
| `ListedComputer`    | The Schema of one Computer in the Answer.                                                                       |
| `ListedPlugin`      | The Schema of one Plugin on that Computer.                                                                      |
| `ConnectionRemoved` | The error for a Computer that was removed.                                                                      |
| `ConnectionTaken`   | The error for a Computer name another machine holds.                                                            |
| `AUTH_PATH`         | `/auth`.                                                                                                        |
| `HEARTBEAT_PATH`    | `/rpc/heartbeat`.                                                                                               |
| `VERSION_HEADER`    | `ke-connect-version`, the CLI's version on every call.                                                          |
| `UPGRADE_REQUIRED`  | `426`, the status for a CLI older than the Minimum CLI.                                                         |
| `outdatedLine`      | The line that tells a User their CLI is too old, or `null`.                                                     |
| `HEARTBEAT_EVERY`   | 5 minutes: how often a Computer sends a Heartbeat when nothing changes.                                         |
| `ONLINE_WITHIN`     | 11 minutes: a Computer heard from within it is online.                                                          |
| `isOnline`          | Whether a Computer is online at a time.                                                                         |
| `PluginStatus`      | Where one Plugin is: Preparing, Starting, Ready, Failed or Stopped, with its line.                              |
| `Statuses`          | Every Plugin's Status, by Plugin.                                                                               |
| `StatusKind`        | The kind of a Status's line: success, warning or danger.                                                        |
| `Detail`            | The Schema of a Status's line, at most 2000 characters.                                                         |
| `statusOf`          | Reads one Plugin's Status, or `null`.                                                                           |
| `statusLine`        | The words one Status is said in.                                                                                |
| `statusTone`        | The dot one Status is drawn with: ready, busy, failed or idle.                                                  |
| `HostApi`           | The Host API's RPC group a Plugin server calls: `SetStatus` and `Credential`.                                   |
| `HOST_PATH`         | Where the Host API answers.                                                                                     |
| `HostStatus`        | The Schema of what a Plugin server says of itself: a line, starting, ready or failed.                           |
| `UnknownToken`      | The error for a token no running Plugin holds.                                                                  |
| `PluginEnv`         | The variables a Plugin server is given, `PLUGIN_COMPUTER`, `CONNECT_CREDENTIAL` and `CONNECT_CLOUD` among them. |
| `TOKEN_HEADER`      | `connect-token`, the header every call to a Plugin server carries.                                              |
| `RPC_PATH`          | Where a Plugin server serves its RPC.                                                                           |
| `MCP_PATH`          | Where a Plugin server serves its MCP.                                                                           |
| `DESCRIBE_FLAG`     | The flag that makes a Plugin server describe itself and exit.                                                   |
| `CHECKS_FLAG`       | The flag that makes a Plugin server run its setup checks, print what failed and exit.                           |
| `ChecksFailed`      | The Schema of what it prints: every message, none when all passed.                                              |
| `sameSecret`        | Compares two secrets in constant time.                                                                          |

### `@kestack/connect-protocol/forward`

| Export                | What it does                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| `Caller`              | The Schema of who calls: You, `Plugin` with its name, or the Bot.                                         |
| `Door`                | The Schema of the door a call comes through: `ui`, `rpc`, `files`, `mcp`, `restart` or `live`.            |
| `mayCall`             | Whether a Caller may call a Plugin through a door: the one access check.                                  |
| `pluginCaller`        | The Caller a Plugin is: the Bot only for the official `bot` with `reach: 'all'`.                          |
| `isOfficial`          | Whether a Source is Connect's own `bot`: from its repository, or a folder.                                |
| `BOT`                 | `bot`, the official Plugin that may become the Bot.                                                       |
| `signForward`         | Signs a forward with the Computer Key: method, Plugin, Computer, path and time.                           |
| `verifyForward`       | Checks a forward's signature and that it is no older than its max age.                                    |
| `FORWARD_HEADER`      | `ke-connect-forward`, the header a signed forward carries.                                                |
| `FORWARD_MAX_AGE`     | 60 seconds, how old a signed forward may be.                                                              |
| `forwardPath`         | The path a forward reaches on a Tunnel: `/plugins/<plugin><rest>`.                                        |
| `UI_PATH`             | `/ui`, where a Plugin door serves its UI's files.                                                         |
| `RESTART_PATH`        | `/restart`, where a signed `POST` restarts a Plugin on its Computer.                                      |
| `HEALTH`              | `/health`, the one path on a Computer's tunnel that needs no signature.                                   |
| `signCredential`      | Signs a Credential, the User, Computer, Plugin and time, with the Computer Key.                           |
| `verifyCredential`    | Checks a Credential's signature and age, giving it back or `null`.                                        |
| `readCredential`      | Reads a Credential's fields without checking it.                                                          |
| `Credential`          | The Schema of a Credential.                                                                               |
| `CREDENTIAL_MAX_AGE`  | Ten minutes, how old a Credential may be.                                                                 |
| `pageOfHost`          | Reads a Plugin door's host, `<plugin>-plugin[-<stage>].<zone>`, or `null`.                                |
| `isPluginName`        | Whether a name can be a Plugin door's Plugin.                                                             |
| `pageHost`            | Writes that host back.                                                                                    |
| `connectHost`         | The host of the Connect a Plugin door belongs to, `[<stage>-]connect.<zone>`.                             |
| `placeOfConnect`      | Reads a Connect host into its stage and zone.                                                             |
| `pageOrigin`          | The origin of a Plugin's door, from its Connect's origin.                                                 |
| `samePlace`           | Whether a Plugin door and a Connect are of the same stage and zone.                                       |
| `allowsOrigin`        | Makes a check of a browser origin against a list of patterns such as `*.x:*`.                             |
| `SESSION_PATH`        | `/connect/computers`, where a door tells its page the account and its Computers.                          |
| `DoorSession`         | The Schema of that answer: `{ account, computers, ui? }`, `ui` the Version the door serves the UI of now. |
| `UI_VERSION_HEADER`   | `x-connect-version`, the Version of the Computer a door's UI file came from.                              |
| `UI_SERVED_ATTRIBUTE` | `data-connect-served`, where the kit tells its page the Version its door serves the UI of.                |
| `DoorComputer`        | The Schema of one Computer a door lists: `{ id, name, online, kind?, version?, status? }`.                |
| `BUNDLE_PATH`         | `/connect/bundle.json`, where a door lists the Bundle of the Version it serves, for the phone.            |
| `Bundle`              | The Schema of that list: `{ name, version, entry, files }`, each file `{ path, sha256, size }`, relative. |
| `BUNDLE_ENTRY`        | `index.html`, the Bundle's native page.                                                                   |

### `@kestack/connect-protocol/frame`

What the Hub and a page it frames say to each other. The page posts
`FrameConnect` with a `MessagePort`, or `FrameFailed`, then the two speak
`HostRpc` over the port (ADRs 0052, 0060).

| Export                           | What it does                                                                                                                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FrameBoot`                      | The Schema of what a page posts first: `FrameConnect`, with its port, or `FrameFailed` with `why`.                                                                                 |
| `HostRpc`                        | The RPC group the Hub serves its frame: `Watch`, `Ready`, `SetFills`, the Phone line, and `Fetch`.                                                                                 |
| `HostState`                      | What `Watch` streams: `insets`, the room a page keeps clear, and `screen`, the screen's own edges; `offers`, `downloads`, `links`, and `page` and `calls` when the Hub knows them. |
| `HostPage`                       | The Plugin, stage and zone a page is for, which a Local page cannot read from its host.                                                                                            |
| `Calls`                          | `direct` or `relay`: how the page calls its own door. Left out means `direct`.                                                                                                     |
| `FetchAsked`                     | One relayed call: `method`, `path` on the page's own door, `headers`, and an optional `body`.                                                                                      |
| `FetchPart`                      | What `Fetch` streams back: one `Head` with `status` and `headers`, then `Bytes`.                                                                                                   |
| `isDoorPath`, `DoorPath`         | Whether a path is one a page may relay: under `/c/` or `/connect/`, with no `.`, `..` or `//`.                                                                                     |
| `isLocalPage`                    | Whether an address is a Local page the phone serves, on `kestack-page:` or under `.kestack-page.invalid`.                                                                          |
| `HUB_ORIGINS_ON_PHONE`           | `capacitor://localhost` and `https://localhost`, the Hub's origins inside Connect's apps.                                                                                          |
| `Insets`, `PhoneOffers`, `Touch` | The frame's space, what the phone offers, and a tap's feel.                                                                                                                        |
| `PhoneDownload`, `DownloadPiece` | A download the phone runs for the page, and one piece of it read back.                                                                                                             |
| `SharedLink`                     | A link another app shared, waiting for the page to take it.                                                                                                                        |
| `HostRefused`                    | The error when the Hub will not do what was asked, with `why`.                                                                                                                     |
| `noPhone`, `zeroInsets`          | What a page is given where there is no phone, and no space to keep clear.                                                                                                          |

### `@kestack/connect-protocol/live`

| Export          | What it does                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------- |
| `LiveLine`      | The Schema of one line: `{ plugins }`, what the Computer reports of each Plugin.              |
| `liveLine`      | Writes one line.                                                                              |
| `LIVE_EMPTY`    | The empty line that shows the line is still open.                                             |
| `LIVE_BEAT`     | 15 seconds, how often the CLI writes it.                                                      |
| `LIVE_TYPE`     | `application/x-ndjson`, the line's content type.                                              |
| `LIVE_PATH`     | `/live`, where a Computer tells of a Plugin.                                                  |
| `REPORT_PATH`   | `/report`, where a signed `POST` has a Computer send its Heartbeat now.                       |
| `EVERY_PLUGIN`  | `connect`, the name that stands for every Plugin on those two paths.                          |
| `HUB_LIVE_PATH` | `/rpc/live/`, where the Hub follows a Computer.                                               |
| `keep`          | Keeps Cloud's answer and a Live line to each Computer in it, asking again only with a reason. |
| `sightHere`     | Whether this page is on screen, and each time someone comes back to it.                       |
| `alwaysSeen`    | A page that is always on screen, for tests.                                                   |

### `@kestack/connect-protocol/package`

| Export              | What it does                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `PluginPackage`     | The Schema of `plugin.json`: name, title, about, MCP, `minCli`, `reach`, `checks`, `runs`, each file's sha256. |
| `PluginPackageJson` | `PluginPackage` read from and written to JSON text.                                                            |
| `Reach`             | The Schema of `reach`: only `all`, which `mayCall` grants to the official `bot` alone.                         |
| `PluginName`        | A Plugin's name, a lowercase folder name of up to 63 characters.                                               |
| `PluginHash`        | A sha256 in hex.                                                                                               |
| `PluginUses`        | The Schema of the Plugins a page may reach: a list of names, or `*`.                                           |
| `SemVer`            | The Schema of a version such as `0.12.0`.                                                                      |
| `belowMinimum`      | Whether a version is older than a minimum.                                                                     |
| `packageHash`       | The sha256 in hex of a `plugin.json`'s bytes.                                                                  |
| `PackageFile`       | The Schema of the file names a built Plugin may ship.                                                          |
| `PackageFileName`   | The Schema of the files a built Plugin may be asked for: `plugin.json` and the files it names.                 |
| `PackageFiles`      | The Schema of `plugin.json`'s `files`.                                                                         |
| `PACKAGE_FILE`      | `plugin.json`.                                                                                                 |
| `SERVER_FILE`       | `server.mjs`.                                                                                                  |
| `UI_FILE`           | `ui.mjs`.                                                                                                      |
| `UI_CSS_FILE`       | `ui.css`.                                                                                                      |
| `ICON_FILE`         | `icon.svg`.                                                                                                    |
| `TABLES_FILE`       | `tables.json`.                                                                                                 |
| `SHARED_MODULES`    | The modules Cloud lends a Plugin UI today.                                                                     |
| `SharedModule`      | The Schema of one of them.                                                                                     |
| `SHARED_SCHEME`     | `connect-shared:`.                                                                                             |
| `sharedSpecifier`   | The specifier `ui.mjs` imports one shared module by.                                                           |
| `sharedIn`          | Every shared module a `ui.mjs` imports.                                                                        |
| `linkShared`        | Points each shared import of a `ui.mjs` at a URL.                                                              |
| `readPackage`       | Reads `plugin.json`'s bytes, failing with `PackageInvalid`.                                                    |
| `loadPackage`       | Reads a built Plugin file by file, checking each against `plugin.json` and `plugin.json` by its hash.          |
| `filesOf`           | The files a `plugin.json` names, with their sha256.                                                            |
| `verify`            | Checks bytes against a sha256.                                                                                 |
| `sha256`            | The sha256 in hex of some bytes.                                                                               |
| `PackageInvalid`    | The error for a built Plugin that does not check out.                                                          |
| `readTables`        | Reads `tables.json` into std-toolkit table snapshots, failing with `TablesUnreadable`.                         |
| `TablesUnreadable`  | The error for a `tables.json` that is not a list of table snapshots.                                           |
| `tableBreaks`       | How a Release's `tables.json` would break the tables kept from earlier Releases, one line each.                |
| `releaseTag`        | The GitHub release tag of a Plugin's version: `<plugin>@<version>`.                                            |
| `releaseAsset`      | The asset that release carries: `<plugin>-<version>.tgz`.                                                      |
| `versionOfTag`      | The semver a tag gives for a Plugin, or `null` when it is another Plugin's or no semver.                       |
| `localVersion`      | The version of a local folder's build: `local-` and the first 12 digits of its content hash.                   |
| `LOCAL_PREFIX`      | `local-`.                                                                                                      |
| `PluginSource`      | The Schema of where a Plugin comes from: `GitHub` with owner, repo and Plugin, or a local `Folder`.            |
| `nameOfSource`      | The Plugin name a Source gives: the GitHub Plugin, or the folder's name, or `null`.                            |
| `parseSource`       | Reads `github.com/<owner>/<repo>#<plugin>` or a folder path, failing with `SourceInvalid`.                     |
| `sourceText`        | Writes a source back as text.                                                                                  |
| `SourceInvalid`     | The error for text that is neither.                                                                            |

### `@kestack/connect-protocol/hub`

| Export               | What it does                                                                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HubApi`             | The Hub's RPC group, signed in: `List`, `Listing`, `Rename`, `Remove`, `PluginList`, `AddPlugin`, `RemovePlugin`, `TurnOn`, `TurnOff`, `Stop`, `Start`, `Reload`. |
| `HUB_PATH`           | `/rpc/app`.                                                                                                                                                       |
| `Connection`         | The ESchema of one Computer as the Hub sees it, with its Plugins.                                                                                                 |
| `ComputerPlugin`     | The Schema of one Plugin on a Computer: Runner, whether it runs, on, Version, Status.                                                                             |
| `PluginEntry`        | The ESchema of one Plugin on the User's Plugin list: name, Source, official (only Connect's own `bot`), the Computers it is off on.                               |
| `DISPLAY_NAME_MAX`   | The longest Display Name.                                                                                                                                         |
| `ConnectionNotFound` | The error for a Computer the User does not have.                                                                                                                  |
| `PluginNotFound`     | The error for a Plugin not on the User's list.                                                                                                                    |
| `PluginOff`          | The error for a Plugin that is off on that Computer.                                                                                                              |
| `ReloadFailed`       | The error when a Computer could not be asked to restart a Plugin, with `why`.                                                                                     |
| `PluginTaken`        | The error for a name already on the User's list.                                                                                                                  |
| `TOOL_SEPARATOR`     | `__`, between the Plugin and the tool in a name of the one MCP.                                                                                                   |
| `toolOf`             | Names a tool of the one MCP: `toolOf('todos', 'add')` is `todos__add`.                                                                                            |
| `splitTool`          | Reads a name of the one MCP back into its Plugin and tool, at the first `__`, or `null`.                                                                          |
| `COMPUTER_ARGUMENT`  | `computer`, the argument Cloud adds to every MCP tool.                                                                                                            |
| `COMPUTERS_TOOL`     | `computers`, the tool Cloud adds to every MCP, listing the Computers.                                                                                             |

## Usage

### Sign a forward and check it on the Computer

Cloud signs every call it forwards to a Computer with that Computer's Key,
and the CLI refuses any call whose signature does not check out.

```ts
import { signForward, verifyForward } from '@kestack/connect-protocol/forward';

const forward = {
  method: 'POST',
  plugin: 'todos',
  computer: 'c1',
  path: '/plugins/todos/rpc',
};

const header = await signForward(computerKey, forward, Date.now());

const ok = await verifyForward(computerKey, forward, header, Date.now());
```

- The signature is HMAC-SHA256 over the method, Plugin, Computer, path and
  the time, sent as `<time>.<signature>` in `ke-connect-forward`.
- A signature older or further ahead than `FORWARD_MAX_AGE` is refused.

### Decide who may call a Plugin

```ts
import { mayCall, pluginCaller } from '@kestack/connect-protocol/forward';

mayCall({ _tag: 'You' }, { plugin: 'todos', door: 'rpc' });
mayCall({ _tag: 'Plugin', name: 'todos' }, { plugin: 'notes', door: 'rpc' });

const caller = pluginCaller({ name: 'bot', reach: 'all', official: true });
mayCall(caller, { plugin: 'todos', door: 'mcp' });
```

- You may call every Plugin; a Plugin only itself; the Bot every Plugin's
  MCP and nothing else.
- `pluginCaller` makes the Bot only of the official `bot` with
  `reach: 'all'`; any other Plugin stays a Plugin.

### Read where a Plugin comes from

```ts
import { Effect } from 'effect';
import { parseSource } from '@kestack/connect-protocol/package';

const github = Effect.runSync(parseSource('github.com/ada/plugins#notes'));
const folder = Effect.runSync(parseSource('./plugins/todos'));
```

- A GitHub address names the newest Release tagged `<plugin>@<version>`.
- A folder is built by the CLI, for development and end-to-end tests.
