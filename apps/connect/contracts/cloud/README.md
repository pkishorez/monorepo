# @kestack/connect-cloud-contract

What Connect's CLI, Cloud and Hub say to each other: the Heartbeat, the signed forward and who may call it, the Live line, the Hub API, Releases and the agent and Chat calls

## Big picture

Connect is three boxes joined by three lines
([ADR 0041](../../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)).
The CLI, Cloud and the Hub never import each other; what they must agree on
over those lines lives here, once. A Plugin UI never speaks this: it speaks
only the Host contract ([`@kestack/connect-host-contract`](../host/README.md)),
and the Hub forwards for it
([ADR 0067](../../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).

It has six doors. `./heartbeat` is the Heartbeat a Computer sends Cloud.
`./forward` is `mayCall`, the one access check
([ADR 0043](../../docs/adr/0043-access-you-a-plugin-bot.md)), the signature
on every forward, Credentials and file links, and the paths a Plugin has on
the Hub's one Cloud origin, `/p/<plugin>/…`. `./live` is the Live line a
Computer tells its changes on. `./hub` is the Hub's calls on Cloud and the one
MCP. `./releases` is the list of official Releases. `./agent` is the agent and
Chat calls on a Computer.

It builds only on [`@kestack/connect-plugin-contract`](../plugin/README.md)
and `foundation/`. Everything is additive only: an older CLI must still
understand it ([AGENTS.md](../../AGENTS.md)). The words are in
[CONTEXT.md](../../CONTEXT.md).

## Install

Private to this monorepo: add `"@kestack/connect-cloud-contract": "workspace:*"`.

- `effect`: every contract is an Effect Schema or RPC group.
- `@kestack/auth-toolkit`: the Heartbeat and Hub groups are signed in.
- `@kestack/std-toolkit`: frozen ESchema versions of what is stored.

## Exports

### `@kestack/connect-cloud-contract/heartbeat`

| Export                                         | What it does                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| `HeartbeatApi`                                 | The Heartbeat's RPC group, signed in: `Report` and `Remove`.                   |
| `Report`, `Answer`, `AuthInfo`                 | The ESchemas of what a Computer reports, Cloud's answer, and where to sign in. |
| `PluginRun`, `Plugin`, `Version`               | One Plugin to run, by its Source and Runner, and older shapes of it.           |
| `ListedComputer`, `ListedPlugin`, `Address`    | A Computer and its Plugins in an older Answer, and a Tunnel URL.               |
| `ConnectionRemoved`, `ConnectionTaken`         | The errors for a Computer removed, and a name another machine holds.           |
| `AUTH_PATH`, `HEARTBEAT_PATH`                  | `/auth` and `/rpc/heartbeat`.                                                  |
| `CONTRACTS_HEADER`, `UPGRADE_REQUIRED`         | The header that carries the CLI's Generations, and `426` for a CLI refused.    |
| `outdatedLine`                                 | The update line for a CLI with no Generations or another Heartbeat, or `null`. |
| `HEARTBEAT_EVERY`, `ONLINE_WITHIN`, `isOnline` | How often a Computer reports, and whether it is online.                        |

### `@kestack/connect-cloud-contract/forward`

| Export                                                             | What it does                                                                |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `mayCall`                                                          | Whether a Caller may call a Plugin through a door: the one access check.    |
| `Door`, `pluginCaller`, `isOfficial`, `BOT`                        | The doors, the Caller a Plugin is, and the official `bot`.                  |
| `signForward`, `verifyForward`                                     | Signs a forward with the Computer Key, and checks it and its age.           |
| `FORWARD_HEADER`, `FORWARD_MAX_AGE`, `forwardPath`                 | The header, 60 seconds, and `/plugins/<plugin><rest>` on a Tunnel.          |
| `UI_PATH`, `RESTART_PATH`, `HEALTH`                                | `/ui`, `/restart` and `/health` on a Computer.                              |
| `signCredential`, `verifyCredential`, `readCredential`             | A Plugin's Credential, signed, checked and read.                            |
| `Credential`, `CREDENTIAL_MAX_AGE`                                 | Its Schema and ten minutes.                                                 |
| `signChatCredential`, `verifyChatCredential`, `readChatCredential` | A Chat's Credential, signed, checked and read.                              |
| `ChatCredential`, `CHAT_CREDENTIAL_MAX_AGE`                        | Its Schema and thirty minutes.                                              |
| `signFileLink`, `verifyFileLink`, `readFileLink`                   | A link to one of a Plugin's Files, signed, checked and read.                |
| `FileLink`, `LINK_MAX_AGE`                                         | Its Schema and one day.                                                     |
| `pluginComputerPath`                                               | `/p/<plugin>/c/<computer>/…`, where the Hub forwards a Plugin's call.       |
| `pluginBundlePath`, `BUNDLE_FILE`                                  | `/p/<plugin>/bundle.json`, where a native Shell finds a Plugin UI's Bundle. |
| `pluginBundleFilePath`                                             | `/p/<plugin>/<file>`, one file of that Bundle, beside `bundle.json`.        |
| `pluginLinkPath`, `pluginFilePath`                                 | `/p/<plugin>/link` and `/p/<plugin>/file/<token>`.                          |
| `readHubPath`, `PLUGIN_PREFIX`, `isComputerId`                     | Reads one of those paths back, or `null` for one that leaves its Plugin.    |
| `Bundle`, `BundleFile`, `BUNDLE_ENTRY`                             | A Bundle's list, each file with its sha256 and size, and `index.html`.      |
| `BUNDLE_FILES`, `BUNDLE_ICON`                                      | The names a Bundle's files may have, and `assets/icon.svg`.                 |

### `@kestack/connect-cloud-contract/live`

| Export                                     | What it does                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `LiveLine`, `liveLine`, `LIVE_EMPTY`       | One line, `{ plugins }`, written, and the empty line that keeps it open. |
| `LIVE_BEAT`, `LIVE_TYPE`                   | 15 seconds, and `application/x-ndjson`.                                  |
| `LIVE_PATH`, `REPORT_PATH`, `EVERY_PLUGIN` | `/live`, `/report`, and `connect` for every Plugin.                      |
| `HUB_LIVE_PATH`                            | `/rpc/live/`, where the Hub follows a Computer.                          |
| `keep`                                     | Keeps Cloud's answer and a Live line to each Computer in it.             |
| `sightHere`, `alwaysSeen`                  | Whether this page is on screen, and one that always is, for tests.       |

### `@kestack/connect-cloud-contract/hub`

| Export                                                                             | What it does                                                        |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `HubApi`, `HUB_PATH`                                                               | The Hub's RPC group on Cloud, signed in, at `/rpc/app`.             |
| `MCP_PATH`                                                                         | `/mcp`, Cloud's one MCP.                                            |
| `Connection`, `ComputerPlugin`, `PluginEntry`                                      | A Computer as the Hub sees it, a Plugin on it, and the Plugin list. |
| `DISPLAY_NAME_MAX`, `REORDER_MAX`                                                  | The longest Display Name, and the most Computers reordered at once. |
| `ConnectionNotFound`, `PluginNotFound`, `PluginOff`, `PluginTaken`, `ReloadFailed` | The errors the Hub's calls fail with.                               |
| `toolOf`, `splitTool`, `TOOL_SEPARATOR`                                            | A tool of the one MCP, `<plugin>__<tool>`, written and read.        |
| `COMPUTER_ARGUMENT`, `COMPUTERS_TOOL`                                              | The argument and the tool Cloud adds to the one MCP.                |

### `@kestack/connect-cloud-contract/releases`

| Export                                                              | What it does                                                      |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `Release`, `ReleaseFrom`, `ReleaseList`, `ReleaseListJson`          | An official Release, where it is built from, and the list.        |
| `releaseOf`, `officialAppOf`, `sourceOfRelease`                     | One Release by name, as the Hub lists it, and as a Source.        |
| `releaseVersion`, `releaseAssetOf`, `releaseTagOf`                  | A Release's version, asset and tag.                               |
| `ReleaseLog`, `ReleaseLogJson`, `LoggedRelease`, `RELEASE_LOG_FILE` | A Plugin's `releases.json`.                                       |
| `newestLogged`, `unloggedLine`                                      | Its newest entry, and the line that says a build is not released. |

### `@kestack/connect-cloud-contract/agent`

| Export                                           | What it does                                              |
| ------------------------------------------------ | --------------------------------------------------------- |
| `AgentsApi`, `AGENTS_PATH`, `HUB_AGENTS_PATH`    | A Computer's agents, Models and Keys, and where they are. |
| `ChatsApi`, `CHATS_PATH`, `HUB_CHATS_PATH`       | A Computer's Chats, and where they are.                   |
| `ChatStart`, `ChatSend`, `ChatRespond`, `OfChat` | What starts, continues and answers a Chat, and names one. |
| `AgentsRefused`, `ChatNotFound`, `ChatRefused`   | The errors those calls fail with.                         |
| `TARGET_HEADER`                                  | `connect-target`, the Computer a Chat is about.           |

## Usage

### Decide who may call a Plugin

```ts
import { mayCall } from '@kestack/connect-cloud-contract/forward';

mayCall({ _tag: 'You' }, { plugin: 'todos', door: 'rpc' });
mayCall({ _tag: 'Plugin', name: 'todos' }, { plugin: 'notes', door: 'rpc' });
```

- You may call every Plugin; a Plugin only itself; the Bot every Plugin's MCP;
  a Chat only its Plugin's MCP on its Target. `forward/tests/truth.test.ts`
  holds every row.

### Route a framed Plugin's call on the Hub's origin

```ts
import {
  pluginComputerPath,
  readHubPath,
} from '@kestack/connect-cloud-contract/forward';

const path = pluginComputerPath('todos', 'c1', '/rpc');
readHubPath(path);
```

- The Hub asks Cloud at `/p/todos/c/c1/rpc` for the page it frames; Cloud
  reads it back, refusing any path that leaves its Plugin, and forwards it
  signed to the Computer.
