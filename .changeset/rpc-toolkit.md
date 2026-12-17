---
'@kestack/rpc-toolkit': patch
---

When an older and a newer side call each other, the call now says which side is older.

**Breaking**

- Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.

**Minor**

- `/snapshot` adds `captureContract`, which describes what each call of an `RpcGroup` sends over the wire, and `diffContract`, which calls each change `quiet` or `breaking` for an older client of a newer server.
- `/rpc/version-gap` adds `versionedClient(group)`. Where a call would die because one side is older, it fails with `VersionGap`, whose `older` is `client` or `server`. When the client is older, it runs `OnOutdated` from `@kestack/std-toolkit/eschema` first.
- `/rpc/message-port` is a new Transport, over a `MessageChannel`, such as a sandboxed iframe's. Its `relay` passes calls on to another Transport unread.
- The websocket `client` takes `dial`, to open its sockets with something other than the global `WebSocket`.

**Patch**

- A websocket `client` still waiting for its URL can now close.
- A close with no code is reported to `watch` as 1006.
