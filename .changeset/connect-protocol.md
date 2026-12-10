---
'@kestack/connect-protocol': patch
---

`@kestack/connect-protocol` is new. It holds what Connect's CLI and Cloud say to each other, so neither imports the other.

- `./heartbeat`: the Heartbeat's contract, `HeartbeatApi`, with its frozen `Report` (v8: the Computer's `kind` and a `ReportedPlugin` per Plugin, with its Release, title, reach, Status and `update`) and `Answer` (v6: a `PluginRun` per Plugin, with its Source and Credential). Also each Plugin's Status, the Host API a Plugin server reports to (`HostApi`, with `SetStatus` and `Credential`), and the variables a Plugin server is given, `PluginEnv`.
- `./forward`: `Caller` (You, a Plugin or the Bot) and `mayCall`, the one check of who may call a Plugin. You may call any Plugin, a Plugin only itself, and the Bot every Plugin's MCP; `pluginCaller` makes the Bot only of the official `bot` with `reach: 'all'`. `signForward` and `verifyForward` sign a forward with the Computer Key, HMAC-SHA256 over its method, Plugin, Computer, path and time, refused after 60 seconds. `signCredential`, `verifyCredential` and `readCredential` make the Credential each Plugin gets, good for ten minutes. Also the Plugin doors' hosts, `<plugin>-plugin.<zone>` and `<plugin>-plugin-<stage>.<zone>` on a PR or demo stage, and `HEALTH`, the one path that needs no signature.
- `./package`: `plugin.json`'s Schema, the files a built Plugin ships, `loadPackage` and `verify`, `tableBreaks`, which says how a Release's `tables.json` would break the tables kept from earlier Releases, `parseSource` for `github.com/<owner>/<repo>#<plugin>` or a local folder, and the Release names `releaseTag`, `releaseAsset`, `versionOfTag` and `localVersion`.
- `./hub`: the Hub's contract, `HubApi`, with `Connection` v9 and the Plugin list's calls, the MCP tokens' calls, and what the MCP through Cloud shares: `MCPS_PATH`, `McpLink`, the `computer` argument, the `computers` tool, and `toolOf` and `splitTool`, which name a tool `<plugin>__<tool>`.
