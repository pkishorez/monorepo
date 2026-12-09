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
- The page is laid out by the kit's `PageShell`. The to-dos are plain rows, 56px tall on a phone, inside the screen's 16px margin, with hairlines that stop at the margin and no card around them. Done to-dos sit under Done, with their count.
- The composer sits in `PageShell`'s dock, so on an iPhone Home Screen app it no longer leaves a gap above Connect's tab bar. `N` still focuses it.
- A to-do slides in when added and out when removed. One you check slides out of the list and into Done, and its title is struck through as it lands.
- Swipe a to-do to the left, or press Delete, to remove it. A row has no remove button. Swipe right from anywhere on the page to open the sidebar of Instances.
- It uses no other Plugin: its Contract says `uses: []`.
- `pnpm dev` opens its page in fake mode on three fake Computers.
