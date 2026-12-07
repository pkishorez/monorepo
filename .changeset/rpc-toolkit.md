---
'@kestack/rpc-toolkit': patch
---

When an older and a newer side call each other, the call can now say which side is older. The websocket client can open its sockets with something other than the global `WebSocket`.

**Breaking**

- Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.

**Minor**

- `@kestack/rpc-toolkit/rpc/version-gap` adds `versionedClient(group)`. It is `RpcClient.make(group)` on any Transport, but a call fails with `VersionGap` where Effect RPC would die because one side is older.
- `VersionGap` has `older: 'client' | 'server'`.
  - It is `server` when the server lacks the call or cannot read its payload.
  - It is `client` when an answer comes at an ESchema version the client does not know. In that case it first runs std-toolkit's `OnOutdated`.
- `@kestack/rpc-toolkit/rpc/message-port` is a fourth Transport, over one end of a `MessageChannel`, such as a sandboxed iframe's.
- Its `client(group, port)` and `server(group, port)` pair like the other Transports. Each value is written the way JSON writes it.
- Its `relay(port, protocol)` passes every call arriving on a port to another Transport's JSON client, and every answer back, without reading either.
- The websocket `client` takes `dial`, which opens each socket in place of the global `WebSocket`. For example, an in-memory socket whose other end is a server in the same page. Its type is `Dial`.

**Patch**

- A close with no code is reported to `watch` as 1006.
- A websocket `client` given its URL as an Effect that waits can now close while it waits. Before, it waited forever if the URL never came.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
