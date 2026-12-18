---
'@kestack/rpc-toolkit': patch
---

A snapshot of a contract says what a change to it breaks for an older client.

**Breaking**

- Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.

**Minor**

- `/snapshot` adds `captureContract`, which describes what each call of an `RpcGroup` sends over the wire, and `diffContract`, which calls each change `quiet` or `breaking` for an older client of a newer server.
- `/rpc/message-port` is a new Transport, over a `MessageChannel`, such as a sandboxed iframe's. Its `relay` passes calls on to another Transport unread.
- The websocket `client` takes `dial`, to open its sockets with something other than the global `WebSocket`.

**Patch**

- A websocket `client` still waiting for its URL can now close.
- A close with no code is reported to `watch` as 1006.
