---
'@kestack/connect-plugin-habits': patch
---

The habits Local Plugin keeps daily habits on one Computer: tick each day off from any device, see current and longest streaks and a twelve-week grid, with MCP tools for agents.

**Minor**

- The first release: its Plugin Server, its MCP tools and its page, built by `connect-plugin build` into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add habits` adds it to a Computer's own registry.
