---
'@kestack/connect-plugin-notes': patch
---

The notes Local Plugin keeps notes on one Computer, edited live from every device: a list with search and pinning, an editor that saves as you type and offers to keep your text or take another device's, and MCP tools for agents. It is the Local Plugin to copy.

**Minor**

- The first release: its Plugin Server, its MCP tools and its page, built by `connect-plugin build` into a Package: `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, `ui.html` for a Sandbox, and its title and `icon.svg`. `pnpm -F connect-dev plugin:add notes` adds it to a Computer's own registry.
- It has todos' shape: `src/plugin.ts` defines it, and `src/server/` serves it in the Kabuki server shape, its table in `db/` and its notes in the `Notes` service under `services/`, which the API (`Watch`, `Create`, `Save`, `Pin`, `Remove`) and the MCP tools (`list_notes`, `read_note`, `write_note`, `append_to_note`) both call. Its doors are `./api`, `./server`, `./ui` and `./ui.html`.
- Its page is a Kabuki tree made with `PluginUi.tree`, opened on its one Instance: the list at `/` and one note at `/n/<id>`, routed by Kabuki's Router. It reaches its own API through `PluginUi.api` and the App through `Host`, for the dialog before a delete and the toast after a copy.
- A note saves 600 ms after typing stops, one save at a time, from the version it started from; when another device saved first it offers to keep your text or take theirs. A note left with a change not yet saved is saved at once, and kept until it is.
