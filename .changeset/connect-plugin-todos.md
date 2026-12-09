---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer, and its page shows every Instance in a sidebar and the to-dos of the one picked.

**Breaking**

- Its page is its own site, `todos-plugin.<zone>`, opened by Connect's page runtime. It is no longer drawn in the App, and has no nested panel and no page per Instance.

**Minor**

- It is back, on the new Plugin model. Its server and Contract work as before: the Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools act on the same to-dos.
- Its page lists every Instance in a sidebar, grouped by Computer, each with its open count and whether it can be reached, and shows the to-dos of the one picked, which is where a new to-do goes. The page remembers the pick; on a phone the sidebar is a drawer opened from the Instance's name, and with one Instance there is no sidebar.
- The to-dos are kept on the device. While a Computer is away, its to-dos stay in the list, read-only, under a banner that names it. Offline, the whole list is read-only.
- The to-dos sit in a rounded card inset from the screen's edges. Done to-dos sit under Done. Swipe a to-do, or press Delete, to remove it.
- It uses no other Plugin: its Contract says `uses: []`.
- `pnpm dev` opens its page in fake mode on three fake Computers.
