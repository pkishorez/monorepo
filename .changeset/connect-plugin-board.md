---
'@kestack/connect-plugin-board': patch
---

The board Local Plugin keeps a kanban board on one Computer: cards in To do, Doing and Done, added, renamed, dragged or moved between columns from any device, every change shown live everywhere, with MCP tools for agents.

**Minor**

- The first release, in the shape every Plugin has: `src/plugin.ts` defines it, `src/server/` serves it in the Kabuki server shape, its table in `db/` and its cards in the `Board` service under `services/`, which the API and the MCP tools both call, and `src/ui/` is its page as a Kabuki tree. Its doors are `./api`, `./server`, `./ui` and `./ui.html`, and it ships its title and `icon.svg`.
- `connect-plugin build` builds it into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add board` adds it to a Computer's own registry.
- Its page is made with `PluginUi.tree` on its one Instance: its Actors reach its API with `PluginUi.api` and the App with `Host`, for the dialog before a delete and the toast after a call that fails.
