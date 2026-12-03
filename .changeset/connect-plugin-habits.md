---
'@kestack/connect-plugin-habits': patch
---

The habits Local Plugin keeps daily habits on one Computer: tick each day off from any device, see current and longest streaks and a twelve-week grid, with MCP tools for agents.

**Minor**

- The first release, in the shape of every Plugin: `src/plugin.ts` defines it, with the day and streak math both halves share, and `src/server/` serves it in the Kabuki server shape, its table in `db/` and its habits in the `Habits` service under `services/`, which the API and the MCP tools both call. Its doors are `./api`, `./server`, `./ui` and `./ui.html`, and it ships its title and `icon.svg`.
- Its page is a Kabuki tree, made with `PluginUi.define` and `PluginUi.tree`: every habit at `/`, one habit at `/h/<id>`. It reaches its own API with `PluginUi.api` and the App through `Host`, and `connect-plugin build` writes `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add habits` adds it to a Computer's own registry.
