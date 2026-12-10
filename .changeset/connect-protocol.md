---
'@kestack/connect-protocol': patch
---

`@kestack/connect-protocol` is new. It holds what Connect's CLI and Cloud say to each other, so neither imports the other.

- `./heartbeat` is the Heartbeat's RPC contract, `HeartbeatApi`, with its frozen `Report` and `Answer` versions and each Plugin's Status, moved from `@kestack/connect/heartbeat` unchanged.
- `./forward` has the Plugin door's hosts and plugin keys, moved from `@kestack/connect-plugin/page`. It adds `Caller` (You, a Plugin, or the Bot) and `mayCall`, the one check of who may call a Plugin: You any Plugin, a Plugin only itself, the Bot every Plugin's MCP and nothing else. `pluginCaller` makes the Bot only of the official `bot` with `reach: 'all'`. `signForward` and `verifyForward` sign a forward with the Computer Key, HMAC-SHA256 over its method, Plugin, Computer, path and time, in `ke-connect-forward`, refused after 60 seconds.
- `./package` has `plugin.json`'s Schema, now with an optional `reach: 'all'`, the file names a built Plugin ships, `loadPackage` and `verify`, `readTables` for `tables.json`, and `parseSource`, which reads where a Plugin comes from: `github.com/<owner>/<repo>#<plugin>` or a local folder.
- `./heartbeat` also has the Host API a Plugin server reports to, `HostApi`, with `SetStatus` and `Credential`, and the variables a Plugin server is given, `PluginEnv`, with `PLUGIN_COMPUTER` and `CONNECT_CREDENTIAL`, `TOKEN_HEADER`, `RPC_PATH`, `MCP_PATH` and `DESCRIBE_FLAG`, moved from `@kestack/connect-plugin/host`. `Directory` and `HTTP_PATH` are gone.
- `./forward` also has `signCredential`, `verifyCredential` and `readCredential`, a Credential the Heartbeat hands each Plugin, signed with the Computer Key for ten minutes, `forwardPath`, and the door hosts `pageOfHost`, `pageHost`, `pageOrigin` and `isPluginName`. Owner tags and Plugin ids are gone.
- `./hub` is new: the Hub's contract, `HubApi`, with `HUB_PATH`, `Connection` v8 and `PluginEntry`, moved from Cloud's `./app`, with the Plugin list's calls.
- `./heartbeat`'s `Report` is v8: `kind`, the Computer's `ComputerKind` (`mac`, `linux` or `windows`), and `plugins`, a `ReportedPlugin` per Plugin with its Release, title, reach, Status and `update`, the line saying why a newer Release is not taken. It replaces v7's `statuses` and `versions`. Its `Answer` is v6, the Plugins a Computer runs as `PluginRun`, each with its Source and Credential.
- `./package` loses the Upload's contract. `PluginSource` and `nameOfSource` live in `./shared`.
- `./forward` also has `HEALTH`, the one path on a Computer's tunnel that needs no signature. The old Tunnel paths, plugin keys and `ke-connect-caller` are gone.
- `./package` also has the registry's paths, `fetchBytes`, and the Version Log, `VersionLog`, `latestOf` and `minCliFor`, moved from `@kestack/connect-plugin/packages` and `/version-log`.
- `./hub` also has the MCP tokens' calls, `TokenList`, `CreateToken` and `RevokeToken`, with `McpToken` and `CreatedToken`, and what the MCP through Cloud shares: `MCPS_PATH` and `McpLink`, the `computer` argument and `computers` tool's names, and `toolOf` and `splitTool`, which name a tool of the one MCP `<plugin>__<tool>`.
- `./package` also has `tableBreaks`, which says how a Release's `tables.json` would break the tables kept from earlier Releases, and the Release names: `releaseTag`, `releaseAsset`, `versionOfTag` and `localVersion`.
- `./hub`'s `Connection` is v9: each Computer's `kind`, and each Plugin's reported `title` and `update`.
