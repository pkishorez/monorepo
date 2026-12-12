# @kestack/rpc-toolkit

## 0.0.7

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - When an older and a newer side call each other, the call can now say which side is older. The websocket client can open its sockets with something other than the global `WebSocket`.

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
