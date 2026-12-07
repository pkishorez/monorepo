---
'@kestack/connect-plugin-habits': patch
---

The habits Local Plugin keeps daily habits on one Computer. Tick off each day from any device, and see current and longest streaks and a twelve-week grid. It has MCP tools for agents.

**Minor**

- This is the first release, in the shape every Plugin has.
- `src/contract/index.ts` defines it, including the day and streak math that the server and the page share.
- `src/server/` serves it as a Kabuki tree of one Actor, `Habits`, over its table in `db/`.
- It has no services.
- The API and the MCP tools are one line each onto its Operations.
- `Habits` is Opening until it has read every habit and every day it was done. Then it is Open.
- When the table cannot be read, `Habits` is Failed with why, and every Operation fails with that reason.
- Each change is written to the table first, so a restart opens on what it had.
- Its doors are `./api`, `./server`, `./ui` and `./ui.html`. It ships its title and `icon.svg`.
- Its page is a Kabuki tree with the server's nouns, made with `PluginUi.define` and `PluginUi.tree`.
- `Habits` is at `/`, with its `HabitList` of every habit. One `Habit` is at `/h/<id>`.
- The page reaches its own API with `PluginUi.api`, and the App through `ConnectUiHost`.
- `connect-plugin build` writes `server.mjs`, `ui.mjs` and `ui.css` for the App's own page once the User trusts it, and `ui.html` for a Sandbox.
- `pnpm -F connect-dev plugin:add habits` adds it to a Computer's own registry.
