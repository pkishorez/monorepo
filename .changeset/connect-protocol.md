---
'@kestack/connect-protocol': patch
---

`@kestack/connect-protocol` is new. It holds what Connect's CLI and Cloud say to each other, so neither imports the other.

- `./heartbeat` is the Heartbeat's RPC contract, `HeartbeatApi`, with its frozen `Report` and `Answer` versions and each Plugin's Status, moved from `@kestack/connect/heartbeat` unchanged.
- `./forward` has the Plugin door's hosts and plugin keys, moved from `@kestack/connect-plugin/page`. It adds `Caller` (You, a Plugin, or the Bot) and `mayCall`, the one check of who may call a Plugin: You any Plugin, a Plugin only itself, the Bot every Plugin's MCP and nothing else. `pluginCaller` makes the Bot only of the official `bot` with `reach: 'all'`. `signForward` and `verifyForward` sign a forward with the Computer Key, HMAC-SHA256 over its method, Plugin, Computer, path and time, in `ke-connect-forward`, refused after 60 seconds.
- `./package` has `plugin.json`'s Schema, now with an optional `reach: 'all'`, the file names a built Plugin ships, `loadPackage` and `verify`, `readTables` for `tables.json`, and `parseSource`, which reads where a Plugin comes from: `github.com/<owner>/<repo>#<plugin>` or a local folder. The Upload's contract sits here until it goes.
