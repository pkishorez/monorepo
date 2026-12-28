# Older MCP clients are served without sessions

`server/mcp` answers MCP 2026-07-28, which keeps no sessions, and also 2025-11-25, 2025-06-18 and 2025-03-26. Codex still speaks an older one, and could not connect at all.

Those versions start with `initialize`, and Effect's server for them keeps a session in memory. A Worker has no memory that outlives a request, so a request of an older version is answered by a server made for it alone: it is initialized, answers the one request, and is thrown away. No session id is ever given out, which those versions allow. A client that sends no version is taken for an old one, as the specification says.

So a call of theirs is stopped by closing its request. A `notifications/cancelled` comes in a request of its own, and stops nothing.

`serveTools` is new beside `serve`, for tools that are only known when someone asks, such as those of an App on a person's own Computer. Each tool names its permission, and the caller is checked as in `serve`.

## Considered Options

- **A Durable Object that holds the session**: rejected. No tool needs anything a session gives, and every API would need one.
- **Only the newest version**: rejected. It shuts out clients people use today.
