---
'@kestack/rpc-toolkit': patch
---

The WebSocket transport serves RPC on a plain HTTP router with `route`, and a client can offer a key with `key`. The key travels as a subprotocol, because a browser can set no other header on a WebSocket, and the server refuses a socket without it before it opens.

A fake network for a FakeWorld, `net` from `@kestack/rpc-toolkit/rpc/fake`: every http and websocket `client` reaches what is served on it in the same page, a browser's included, and its controls cut a host, hold every answer, and let them go. `netHttpServerLayer` serves a program at an address on it. The websocket `client` now opens its sockets with the `WebSocketConstructor` its context gives, when no `dial` is given, and `makeKey` makes the key `route` asks for.

A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.

The Connect UI's fake world runs two Computers, each with its own Launcher, folder, sign-in and Connect server, and its Scenes play Ada signed in on both and one going away. The Launcher's fake `connectProcess` gives the Connect server only the services named in `gives`, as a computer gives a process only its network; rpc-toolkit's fake `netServices` are those services on the fake network.

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

An App server serves with the key of the first `Setup` it is sent, one per start.

**Breaking:** the fake network's `HoldAnswers` and `LetAnswersGo` take `{ host }`, so one part of a system slows down while the others answer. Give the host that was meant, or run one for each.

`@kestack/rpc-toolkit/mcp`: `mcpRoute` answers MCP tools on an HTTP router to whoever has the key, `askTools` and `askTool` ask such a route, and `offerTools` keeps a server's tools equal to a list that changes, to pass on the tools of others.

The message-port `server` takes `onUnknownCall`, told the name of a call its group does not have: the other end was built with another version of it.
