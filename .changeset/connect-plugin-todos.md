---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer, and its page shows every Instance in a sidebar and the to-dos of the one picked.

**Breaking**

- Its page is its own site, `todos-plugin.<zone>`, opened by Connect's page runtime. It is no longer drawn in the App, and has no nested panel and no page per Instance.

**Minor**

- It is back, on the new Plugin model. Its server and Contract work as before: the Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools act on the same to-dos.
- Its page lists every Instance in a sidebar, grouped by Computer, each with its open count and whether it can be reached, and shows the to-dos of the one picked, which is where a new to-do goes. The page remembers the pick; on a phone the sidebar is a drawer opened from the page's title, and with one Instance there is no sidebar.
- The to-dos are kept on the device. While a Computer is away, its to-dos stay in the list, read-only, under a banner that names it. Offline, the whole list is read-only.
- The page is laid out by the kit's `PageShell`. Its title is the picked Computer, with a chevron that opens the drawer, and under it how many to-dos are left, and the Instance's name when that Computer runs more than one.
- The to-dos are spacious rows with a round checkbox and no lines between them. Done to-dos fold under a Done line with their count, closed until you open it.
- The drawer groups the Instances by Computer, under each Computer's name and whether it can be reached. The one shown is filled and has a check; each shows its open count.
- With no to-dos, the page says so in the middle of the screen and where a new one is kept. While a Computer is away or the device is offline, the banner alone says why nothing can be added.
- The composer sits in `PageShell`'s dock, so on an iPhone Home Screen app it no longer leaves a gap above Connect's tab bar. It is one rounded field, in 16px text on a phone so iOS doesn't zoom, with a round Add button inside it that appears once you type. Enter adds too, and `N` focuses it.
- Checking a to-do fills its circle and strikes its title through, then it leaves the list a moment later; uncheck it within that moment and it stays. A new to-do fades in at the top. The rows around one that leaves or arrives slide into place, and nothing animates when the page opens or another Instance is picked. Under reduced motion only the fades remain.
- Swipe a to-do to the left, or press Delete, to remove it. A row has no remove button. Swipe right from anywhere on the page to open the sidebar of Instances.
- Its sidebar opens with Connect's own gestures, so a swipe right opens it the same as in the rest of the app.
- It uses no other Plugin: its Contract says `uses: []`.
- `pnpm dev` opens its page in fake mode on three fake Computers.
