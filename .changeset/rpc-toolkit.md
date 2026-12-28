---
'@kestack/rpc-toolkit': patch
---

The WebSocket transport serves RPC on a plain HTTP router with `server` from `@kestack/rpc-toolkit/rpc/websocket/long-running`, and a client can offer a key with `key`. The key travels as a subprotocol, because a browser can set no other header on a WebSocket, and the server refuses a socket without it before it opens.

A fake network for a FakeWorld, `net` from `@kestack/rpc-toolkit/rpc/fake`: every http and websocket `client` reaches what is served on it in the same page, a browser's included, and its controls cut a host, hold every answer, and let them go. `netHttpServerLayer` serves a program at an address on it. The websocket `client` now opens its sockets with the `WebSocketConstructor` its context gives, when no `dial` is given, and `makeKey` makes the key that server asks for.

A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.

The Connect UI's fake world runs two Computers, each with its own Launcher, folder, sign-in and Connect server, and its Scenes play Ada signed in on both and one going away. The Launcher's fake `connectProcess` gives the Connect server only the services named in `gives`, as a computer gives a process only its network; rpc-toolkit's fake `netServices` are those services on the fake network.

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

An App server serves with the key of the first `Setup` it is sent, one per start.

**Breaking:** the fake network's `HoldAnswers` and `LetAnswersGo` take `{ host }`, so one part of a system slows down while the others answer. Give the host that was meant, or run one for each.

`sameKey` from `@kestack/rpc-toolkit/rpc/websocket` compares a key someone offers with the right one, without telling by its timing how much of it was right.

The message-port `server` takes `onUnknownCall`, told the name of a call its group does not have: the other end was built with another version of it.

The Durable Object server's `connection` takes `keep`, asked before a stream sends anything and after each call: it gives null, or the close code and reason that end the socket. No timer keeps the Durable Object awake for it. With `keep`, a socket whose connection value cannot be read after a sleep is closed, and its client connects again.

**Breaking:** the Durable Object `server` moved from `@kestack/rpc-toolkit/rpc/websocket` to `@kestack/rpc-toolkit/rpc/websocket/durable-object`, and runs in an Alchemy Durable Object only. It takes the group, its handlers and an optional `connection`, reads the object's state itself, and returns `fetch`, `webSocketMessage` and `webSocketClose`. `state`, `upgrade`, `streams`, `fromDurableObjectState`, `attachmentStreamStore`, `sqliteStreamStore` and their types are gone: what must survive a sleep is always kept in the object's own SQLite, so a long cookie or token no longer overflows the 2 KB a socket can carry. `@kestack/rpc-toolkit/rpc/websocket/durable-object/fake` has a Durable Object for tests.

**Breaking:** `@kestack/rpc-toolkit/alchemy` is gone, with `DurableRpcWorker` and `RpcWorker`. Declare the Worker and its Durable Object with Alchemy, and return what `server` gives from the object; for `RpcWorker` use Alchemy's `Cloudflare.RpcWorker`.

**Breaking:** `route` is no longer in `@kestack/rpc-toolkit/rpc/websocket`: it is `server` from `@kestack/rpc-toolkit/rpc/websocket/long-running`, with the same arguments. A call no longer carries the headers its socket opened with: take what you need from them with `connection`.

**Breaking:** the message-port `server` takes its handlers second, as every other `server` does: `server(group, handlers, port)`, in place of `Layer.provide`.

The long-running `server` takes `connection`, as the Durable Object one does: a value worked out as a socket opens and given to every handler, and `keep`, which says when to close it.

`ReopenWhen` from `@kestack/rpc-toolkit/rpc` is a Stream an app or a toolkit provides: every websocket `client` opens a new socket each time it emits.
