# @kestack/rpc-toolkit

## 0.0.9

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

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

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a)]:
  - @kestack/kabuki@0.0.9
  - @kestack/std-toolkit@0.0.9

## 0.0.8

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.

- Updated dependencies [[`3abe2ee`](https://github.com/pkishorez/monorepo/commit/3abe2ee7ffb5c31eadef47475eb1f6be20ef4ea4)]:
  - @kestack/std-toolkit@0.0.8

## 0.0.7

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - A snapshot of a contract says what a change to it breaks for an older client.

  **Breaking**

  - Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.

  **Minor**

  - `/snapshot` adds `captureContract`, which describes what each call of an `RpcGroup` sends over the wire, and `diffContract`, which calls each change `quiet` or `breaking` for an older client of a newer server.
  - `/rpc/message-port` is a new Transport, over a `MessageChannel`, such as a sandboxed iframe's. Its `relay` passes calls on to another Transport unread.
  - The websocket `client` takes `dial`, to open its sockets with something other than the global `WebSocket`.

  **Patch**

  - A websocket `client` still waiting for its URL can now close.
  - A close with no code is reported to `watch` as 1006.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/std-toolkit@0.0.7

## 0.0.6

### Patch Changes

- Updated dependencies [[`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed)]:
  - @kestack/std-toolkit@0.0.6

## 0.0.5

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`6a64461`](https://github.com/pkishorez/monorepo/commit/6a6446178baa61df7df5cc1b8272ae56e38c962c) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The websocket `client` takes `watch`, told of each socket's first frame and how it closed. `SocketWatch` and `SocketClose` are exported.
- Updated dependencies [[`8b4ff10`](https://github.com/pkishorez/monorepo/commit/8b4ff102bf78eb9bf94125e59b9657baafe0f19e)]:
  - @kestack/std-toolkit@0.0.5

## 0.0.4

### Patch Changes

- Updated dependencies []:
  - @kestack/std-toolkit@0.0.4

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - - Breaking: each Transport is its own door (`rpc/http`, `rpc/websocket`, `rpc/in-process`, `http-api`); the `Rpc` and `HttpApi` namespaces are gone.
  - `onExit` lets a Client Implementation see how a call ended.
  - The websocket `client` takes `protocols`.
- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - @kestack/std-toolkit@0.0.3

## 0.0.2

### Patch Changes

- Updated dependencies []:
  - @kestack/std-toolkit@0.0.2

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: three entry points, `rpc`, `http-api` and `alchemy`, replace the old ones (`rpc/cannotation`, `http/cannotation`, `rpc/invocation`, `rpc/websocket-client`, `rpc/cloudflare/*`). The Cannotation is now Middleware (`Rpc.middleware`, `HttpApi.middleware`). `Rpc` has three Transports, each a client and server pair: `http`, `websocket` and the new `inProcess`, which calls the handlers in the same process.

  The websocket server can keep stream state in the Durable Object's SQLite (`Rpc.websocket.streams.sqlite`) instead of the 2 KB socket attachment, closes a socket whose saved state is lost with `RESUME_LOST` so the client resubscribes, and its client `url` may be an Effect run before every connect. `@kestack/std-toolkit` is now a required peer. Needs Effect `^4.0.0`.

- Updated dependencies [[`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9)]:
  - @kestack/std-toolkit@0.0.1
