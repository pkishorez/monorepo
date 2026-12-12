# A Plugin asks `ke-connect` through the Host API

> **Status:** partly replaced by [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md) and [ADR 0042](./0042-a-plugin-is-tables-actions-and-a-ui.md). A Plugin sets its Status through `Plugin.status`; the Directory, the Key and calls to other Plugins are gone.

A Plugin Server learns anything outside itself only by asking `ke-connect`,
through the Host API: an Effect RPC `ke-connect` serves to each Plugin on a
socket of that Plugin's own, named in `KE_HOST_SOCKET`. It answers `Self`,
this Computer and this Plugin, and `Directory`, a stream of every Computer
of the User with its tunnel URL and Key, and each one's Plugins with their
Status and the URLs of their API and MCP. A Plugin calls another Plugin
there like any caller, with the Key in the `ke-connect-key` header; the
tunnel's router passes it on as it does every call. A Plugin UI never asks
Connect for any of this: it talks only to its own Plugin Server, which
decides what of the Directory its Plugin API passes on.

This replaces how [ADR 0003](./0003-each-plugin-is-handed-the-directory.md)
said the Directory arrives, as Kabuki Props pushed on each Heartbeat, and
[ADR 0009](./0009-a-plugin-server-is-a-kabuki-root-actor.md)'s Props with
it; who may reach whom is unchanged. To answer, `ke-connect` learns every
Computer of the User from the Heartbeat's answer, which Connect Cloud fills
from its Computers and from each Plugin Contract's `about` and whether it
has an MCP. So every Computer now holds the Keys of the User's other
Computers, which until now only the App held. A Key rotates hourly; a
caller that meets an expired one waits for the next `Directory`, at most
one Heartbeat away.

A Plugin that needs none of it, such as `todos`, never calls it. The first
that does is `bot`, which hands Claude Code the MCPs the User picks for a
chat.

## Considered Options

- **The Directory pushed as Props**, as ADR 0003 had it: rejected. Every
  Plugin would carry every Key whether it needs them or not, and a Plugin
  could ask nothing else later without a second channel.
- **`ke-connect` forwarding each call itself**, with no Key handed out:
  rejected. The tunnel's router already forwards every call by its Key; a
  second router in `ke-connect` would add a hop and say nothing new.
- **The Node IPC channel** a Plugin already reports Ready on: rejected.
  Effect RPC has no ready transport for it, and the socket names the caller
  as surely.
