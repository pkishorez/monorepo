---
'@kestack/connect-plugin-board': patch
---

The board Local Plugin keeps a kanban board on one Computer: cards in To do, Doing and Done, added, renamed, dragged or moved between columns from any device, every change shown live everywhere, with MCP tools for agents.

**Minor**

- The first release, in the shape every Plugin has: `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree of one Actor, the Board, over its table in `db/`, with no services: the API and the MCP tools are one line each onto its Operations, `watch`, `list`, `add`, `move`, `rename` and `remove`. `src/ui/` is its page, a Kabuki tree with the same nouns: the Board, a Column per column and a Card per card. Its doors are `./api`, which also exports `Listed`, a card as `list_cards` gives it, `./server`, `./ui` and `./ui.html`, and it ships its title and `icon.svg`.
- The Board is Opening until it has read every card from the table, then Open, or Failed with why, and every Operation then fails with that reason. Each Operation writes the table first, so a restart opens on the same board.
- `connect-plugin build` builds it into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add board` adds it to a Computer's own registry.
- Its page is made with `PluginUi.tree` on its one Instance: its Actors reach its API with `PluginUi.api` and the App with `ConnectUiHost`, for the dialog before a delete and the toast after a call that fails.
