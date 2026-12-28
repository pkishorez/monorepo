# 6. The Durable Object server is built on Alchemy and SQLite

Date: 2026-12-28

## Status

Accepted. Replaces the Alchemy-independent runtime of [ADR 0003](./0003-rpc-owns-runtime-and-deployment-integrations.md), and gives each websocket server a door of its own, beside the `rpc/websocket` door of [ADR 0005](./0005-one-door-per-transport-named-exports.md).

## Context

The websocket `server` was written for any host. It took `state` and `upgrade`, which Alchemy's own values fitted, and `fromDurableObjectState` built them for a Durable Object written without Alchemy. That second way never worked in full: only a new connection got the wrapped socket the server needs, not a message or a close. Nobody used it, as every kestack Durable Object is an Alchemy one.

It also took a Stream Store, by default the socket's attachment. That holds about 2 KB, and auth-toolkit keeps the cookie of the upgrade there, so an ordinary sign-in could overflow it.

## Decision

There are two websocket servers, and both live in the websocket Transport's folder: `server/long-running`, the former `route`, and `server/durable-object`. Each has a door that exports `server`, and both take the group and its handlers first. The doors are apart because the second imports Alchemy, which must never reach a browser or a Node program. Both take the same `connection`; only the Durable Object one also takes its `schema`, as only there is the value stored. The `alchemy` door is gone, and with it `RpcWorker`, which only renamed Alchemy's own, and `DurableRpcWorker`, which nobody used and which could not take a Guard or another route.

The Durable Object `server` makes the choices itself. It takes the group and its handlers, and a `connection` when there is one. It reads Alchemy's `DurableObjectState` from its context, and keeps what must survive a sleep in that object's SQLite through std-toolkit. It returns `fetch`, `webSocketMessage` and `webSocketClose`, the names the Durable Object returns, so an object that serves nothing else returns it as it is.

`checkpoint` and `InvocationKind` stay in `rpc/websocket`, because a handler that uses them runs on every Transport, and must not import Alchemy to do so.

`rpc/websocket/durable-object/fake` has a Durable Object for tests, built on Alchemy's own wrappers, which this package's tests and auth-toolkit's both use.

## Considered options

- **Finish the way without Alchemy.** Rejected: more to keep working for nobody.
- **Keep the server in an `alchemy` folder beside `rpc`.** Rejected: a door is enough to keep Alchemy out, and the folder hid that the websocket has two servers.
- **Keep the attachment as a second Stream Store.** Rejected: one that fails in production once a cookie is long is not worth a setting.

## Consequences

`fromDurableObjectState`, `attachmentStreamStore`, `sqliteStreamStore`, and the types of the host and the Stream Store are gone. The Durable Object's class must be SQLite-backed, as every class Alchemy makes is. A socket opened by the old server has no row, so it is closed with `RESUME_LOST` and its client connects again.
