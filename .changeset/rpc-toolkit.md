---
'@kestack/rpc-toolkit': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `alchemy` and `@alchemy.run/cloudflare` must be `2.0.0-beta.88`. The first deploy upgrades the Cloudflare state store of the whole account, and an older Alchemy then refuses it: update every project that shares the store together.
- **Breaking:** the Durable Object `server` moved from `rpc/websocket` to `rpc/websocket/durable-object`, and runs in an Alchemy Durable Object only. It takes the group, its handlers and an optional `connection`, reads the object's state itself, and returns `fetch`, `webSocketMessage` and `webSocketClose`. `state`, `upgrade`, `streams`, `fromDurableObjectState`, `attachmentStreamStore`, `sqliteStreamStore` and their types are gone.
- **Breaking:** `@kestack/rpc-toolkit/alchemy` is gone, with `DurableRpcWorker` and `RpcWorker`. Declare the Worker and its Durable Object with Alchemy, and return what `server` gives from the object. For `RpcWorker` use Alchemy's `Cloudflare.RpcWorker`.
- **Breaking:** the message-port `server` takes its handlers second, as every other `server` does: `server(group, handlers, port)`, in place of `Layer.provide`.

**Minor**

- `rpc/websocket/long-running` serves RPC over WebSockets on a plain HTTP router, for a program that keeps running. A client can offer a key with `key`, and the server refuses a socket without it before it opens. `makeKey` makes such a key, and `sameKey` compares two without telling by its timing how much was right.
- Both WebSocket servers take `connection`: a value worked out as a socket opens and given to every handler, and `keep`, which says when to close it.
- `ReopenWhen` from `rpc` is a Stream an app or a toolkit provides: every websocket `client` opens a new socket each time it emits.
- `rpc/fake` gives `net`, a fake network for a FakeWorld: every http and websocket `client` reaches what is served on it in the same page. Its controls cut a host, hold a host's answers, and let them go, and its state says which hosts are asked and held. `netHttpServerLayer` serves a program at an address on it, and `netServices` are the network services a fake process gets. It needs `@kestack/kabuki`, a new optional peer.
- `rpc/websocket/durable-object/fake` has a Durable Object for tests.
- `PortFile`, from `rpc/message-port`, is a Schema for a `Blob` or `File` that crosses a message port as itself.
- The message-port `server` takes `onUnknownCall`, told the name of a call its group does not have: the other end was built with another version of it.
- The websocket `client` opens its sockets with the `WebSocketConstructor` its context gives, when no `dial` is given.
- The websocket `client` and the long-running `server` take `binary`: calls that carry bytes, such as a `Schema.Uint8Array`, then cross as bytes, not as text. Both ends must say so; JSON stays the default.

**Patch**

- What must survive a Durable Object's sleep is kept in the object's own SQLite, so a long cookie or token no longer overflows the 2 KB a socket can carry.
- MessagePort requests and responses in a queue are processed without an extra scheduler yield for each, on the client, server and relay.
- A package whose RPCs use auth-toolkit's `Authz.ownApps` builds its type declarations: `rpc` exports `MiddlewareTag`.
