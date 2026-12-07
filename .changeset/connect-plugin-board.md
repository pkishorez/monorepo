---
'@kestack/connect-plugin-board': patch
---

The board Local Plugin keeps a kanban board on one Computer, with cards in To do, Doing and Done. You can add, rename, drag or move cards between columns from any device, and every change shows live everywhere. It has MCP tools for agents.

**Minor**

- This is the first release, in the shape every Plugin has.
- `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree of one Actor, the Board, over its table in `db/`.
- It has no services.
- The API and the MCP tools are one line each onto its Operations: `watch`, `list`, `add`, `move`, `rename` and `remove`.
- `src/ui/` is its page, a Kabuki tree with the same nouns: the Board, a Column per column and a Card per card.
- Its doors are `./api`, `./server`, `./ui` and `./ui.html`. It ships its title and `icon.svg`.
- `./api` also exports `Listed`, a card as `list_cards` returns it.
- The Board is Opening until it has read every card from the table. Then it is Open, or Failed with why.
- When the Board is Failed, every Operation fails with that reason.
- Each Operation writes to the table first, so a restart opens on the same board.
- `connect-plugin build` builds it into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox.
- `pnpm -F connect-dev plugin:add board` adds it to a Computer's own registry.
- Its page is made with `PluginUi.tree` on its one Instance.
- Its Actors reach its API with `PluginUi.api`.
- They reach the App with `ConnectUiHost`, for the dialog before a delete and the toast after a call that fails.
