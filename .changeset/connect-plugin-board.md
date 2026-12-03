---
'@kestack/connect-plugin-board': patch
---

The board Local Plugin keeps a kanban board on one Computer: cards in To do, Doing and Done, added, renamed, dragged or moved between columns from any device, every change shown live everywhere, with MCP tools for agents.

**Minor**

- The first release: its Plugin Server, its MCP tools and its page, built by `connect-plugin build` into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add board` adds it to a Computer's own registry.
