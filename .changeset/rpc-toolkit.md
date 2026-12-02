---
'@kestack/rpc-toolkit': patch
---

A call between an older and a newer side can say which side is older, and the websocket client can open its sockets with something other than the global `WebSocket`.

**Breaking**

- Peer `effect` is now `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` are `2.0.0-beta.87`.

**Minor**

- `@kestack/rpc-toolkit/rpc/version-gap`: `versionedClient(group)` is `RpcClient.make(group)` on any Transport whose every call fails with `VersionGap` where Effect RPC would die because one side is older.
- `VersionGap`, with `older: 'client' | 'server'`: a server that lacks the call or cannot read its payload is `server`; an answer at an ESchema version the client does not know is `client`, and first runs std-toolkit's `OnOutdated`.
- `@kestack/rpc-toolkit/rpc/message-port`: a fourth Transport over one end of a `MessageChannel`, such as a sandboxed iframe's. `client(group, port)` and `server(group, port)` pair as the others do, each value written as JSON writes it; `relay(port, protocol)` passes every call arriving on a port to another Transport's client that speaks JSON, and every answer back, without reading either.
- The websocket `client` takes `dial`, what opens each socket in place of the global `WebSocket`, such as an in-memory one whose other end is a server in the same page. Its type is `Dial`.

**Patch**

- A close with no code is reported to `watch` as 1006.
- A websocket `client` given its URL as an Effect that waits can now close while it waits, instead of waiting for ever if the URL never came.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes.
