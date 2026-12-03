---
'@kestack/connect-plugin-notes': patch
---

The notes Local Plugin keeps notes on one Computer, edited live from every device: a list with search and pinning, an editor that saves as you type and offers to keep your text or take another device's, and MCP tools for agents. It is the Local Plugin to copy.

**Minor**

- The first release: its Plugin Server, its MCP tools and its page, built by `connect-plugin build` into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add notes` adds it to a Computer's own registry.
