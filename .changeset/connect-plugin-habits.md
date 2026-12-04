---
'@kestack/connect-plugin-habits': patch
---

The habits Local Plugin keeps daily habits on one Computer: tick each day off from any device, see current and longest streaks and a twelve-week grid, with MCP tools for agents.

**Minor**

- The first release, in the shape of every Plugin: `src/contract/index.ts` defines it, with the day and streak math both halves share, and `src/server/` serves it as a Kabuki tree of one Actor, `Habits`, over its table in `db/`, with no services: the API and the MCP tools are one line each onto its Operations.
- `Habits` is Opening until it has read every habit and every day it was done, then Open, or Failed with why when the table cannot be read, and every Operation then fails with that reason. Each change is written to the table first, so a restart opens on what it had. Its doors are `./api`, `./server`, `./ui` and `./ui.html`, and it ships its title and `icon.svg`.
- Its page is a Kabuki tree with the server's nouns, made with `PluginUi.define` and `PluginUi.tree`: `Habits` at `/`, its `HabitList` of every habit, and one `Habit` at `/h/<id>`. It reaches its own API with `PluginUi.api` and the App through `ConnectUiHost`, and `connect-plugin build` writes `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox. `pnpm -F connect-dev plugin:add habits` adds it to a Computer's own registry.
