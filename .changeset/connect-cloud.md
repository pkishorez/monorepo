---
'@kestack/connect-cloud': patch
---

Cloud is rewritten as one Cloudflare Worker and its D1 database. It serves the Hub, knows where each Computer is, and is the only one that can reach it.

- It answers only CLI 0.0.7 or newer. Everyone signs in once more.
- Each account has its own list of Plugins, empty at first. Connect's own apps come from the release list Cloud serves.
- Every Plugin has its own address, `<plugin>-plugin.<zone>`, where it installs on its own and opens offline. A call reaches a Computer only for its owner, signed by Cloud.
- A file link works without a cookie, so a `<video>` can play from a Computer.
- `connect.<zone>/mcp` is one MCP over every Plugin, for Connect's own agent.
- A Status shows as it changes, over a line that stays open, and Cloud is asked far less.
