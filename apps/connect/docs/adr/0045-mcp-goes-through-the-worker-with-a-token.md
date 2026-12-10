# MCP goes through the Worker, with a token

An MCP client reaches Plugins only through the Worker, on the You line, never
a Computer's Tunnel. There are two kinds of MCP, both streamable HTTP:

- **A Plugin's MCP**, `<plugin>-plugin.<zone>/mcp`: that Plugin's tools over
  every Computer that runs it.
- **One MCP for every Plugin**, `connect.<zone>/mcp`: every Plugin's tools,
  each named `<plugin>__<tool>`. A Plugin's name never holds `_`, so the
  first `__` splits it.

`GET connect.<zone>/mcps` lists each Plugin's MCP URL.

**A token, not the cookie.** The User makes an MCP token in the Hub
(`CreateToken`), sees it once, lists and revokes it. Cloud keeps only its
SHA-256. The client sends it as `Authorization: Bearer <token>`. A token
means You. A Plugin's Credential is the other source: it is
`Plugin(p)`, or the Bot when Cloud knows `p` is the official `bot` with
`reach: 'all'` (ADR 0043). Every MCP route asks `mayCall(caller, { plugin,
door: 'mcp' })`; the one MCP shows only the Plugins the caller may call.
An OAuth sign-in for Claude will be one more source giving the same
result.

**Not for web pages.** A request with an Origin other than the Hub's own is
refused 403, and no MCP route sends CORS headers, so a page cannot use a
leaked token.

**A `computer` argument.** The Worker adds one string argument, `computer`,
to every tool: the id of one of the User's Computers the Plugin is on,
listed as an enum. It is required when the Plugin is on more than one
Computer, optional when on one. A call without it goes to the only online
Computer, or is a tool error that says which to pick. A `computers` tool
lists them. The Worker takes `computer` off before forwarding, and knows
nothing else of a tool. An unknown or offline Computer is a tool error the
model can read, not an HTTP error.

**A session per call.** The Worker keeps nothing between requests, and the
kit's MCP needs a session. So each forwarded call opens a session on the
Computer (`initialize`), sends the call, and closes it (`DELETE`) when the
answer ends. The client gets no session id. `initialize` itself is answered
from the newest online Computer, or by the Worker when none is.

## Considered Options

- **Hand the client a session that names Computer sessions**: rejected. A
  client keeps the one session id it got at `initialize`, and the Computers
  it calls change after that.
- **Answer from the Worker with a sessionless MCP revision**: rejected for
  now. MCP clients speak the 2025 revisions, and translating would make the
  Worker understand tools.

## Consequences

- A forwarded call costs three round trips through the Tunnel.
- Cloud cannot yet tell the Bot: the Heartbeat does not carry a Plugin's
  `reach`, so every Credential is `Plugin(p)` until it does.
- A Plugin tool with its own `computer` input loses it to the Worker's.

## Update

The kit's MCP is now sessionless: it also speaks MCP `2026-07-28`, where
each POST carries its own metadata, so a call needs no `initialize` and no
session first. A forwarded call is now one round trip through the Tunnel,
with no `DELETE` after it, and the Worker answers `initialize` itself from
the Computer's `server/discover`.

Cloud now knows a Plugin's `reach`: the Heartbeat (Report v8) carries it
for each Plugin, so a Credential of the official `bot` whose Computer
reports `reach: 'all'` is the Bot.
