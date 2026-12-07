---
'@kestack/connect-plugin-notes': patch
---

The notes Local Plugin keeps notes on one Computer, edited live from every device. It has a list with search and pinning, an editor that saves as you type, and MCP tools for agents. When another device saved first, the editor lets you keep your text or take theirs. It is the Local Plugin to copy.

**Minor**

- This is the first release. It has a Plugin Server, MCP tools and a page.
- `connect-plugin build` builds it into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. The Package also has its title and `icon.svg`.
- `pnpm -F connect-dev plugin:add notes` adds it to a Computer's own registry.
- It has the same shape as todos. `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree of one Actor, `Notes`, over its table in `db/`.
- It has no services.
- The API (`Watch`, `Create`, `Save`, `Pin`, `Remove`) and the MCP tools (`list_notes`, `read_note`, `write_note`, `append_to_note`) are one line each onto its Operations.
- `Notes` is Opening until it has read every note from the table. It holds each request until then, then it is Open.
- When the table cannot be read, `Notes` is Failed with why, and every request fails with that reason.
- Changes are written one at a time, in order. A restart opens on what the table holds.
- Its doors are `./api`, `./server`, `./ui` and `./ui.html`.
- Its page is a Kabuki tree made with `PluginUi.tree`, opened on its one Instance.
- The list is at `/` and one note is at `/n/<id>`, routed by Kabuki's Router.
- The page reaches its own API through `PluginUi.api`.
- It reaches the App through `ConnectUiHost`, for the dialog before a delete and the toast after a copy.
- A note saves 600 ms after you stop typing, one save at a time, from the version it started from.
- When another device saved first, it offers to keep your text or take theirs.
- When you leave a note with unsaved changes, it saves at once and keeps the changes until the save is done.
