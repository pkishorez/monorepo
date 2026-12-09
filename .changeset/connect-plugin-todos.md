---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer, and its Plugin UI shows every Computer that runs it in a sidebar and the to-dos of the one picked.

**Breaking**

- Its Plugin UI is its own site, `todos-plugin.<zone>`, opened by the kit's page runtime. It is no longer drawn in the Hub, and has no nested panel and no page per Computer.
- It runs once on a Computer, so its sidebar lists Computers, not Instances. A to-do saved on this device under an Instance is fetched again from its Computer; a pick remembered as an Instance falls back to the first reachable Computer.
- Its Version Log is `versions.json`, every hash of `releases.json` kept, each with the Minimum CLI it needs as `minCli`.

**Minor**

- It is back, on the new Plugin model. Its server and Contract work as before: the Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools act on the same to-dos.
- Its Plugin UI lists every Computer that runs todos in a sidebar, each with its open count and whether it can be reached, and shows the to-dos of the one picked, which is where a new to-do goes. The page remembers the pick; on a phone the sidebar is a drawer opened from the page's title, and with one Computer there is no sidebar.
- The to-dos are kept on the device. While a Computer is away, its to-dos stay in the list, read-only, under a banner that names it. Offline, the whole list is read-only.
- The page is laid out by the kit's `PageShell`. Its title is the picked Computer, with a chevron that opens the drawer, and under it how many to-dos are left.
- The to-dos are spacious rows with a round checkbox and no lines between them. Done to-dos fold under a Done line with their count, closed until you open it.
- In the drawer, the Computer shown is filled and has a check, and each shows its open count and whether it can be reached.
- With no to-dos, the page says so in the middle of the screen and where a new one is kept. While a Computer is away or the device is offline, the banner alone says why nothing can be added.
- The composer sits in `PageShell`'s dock, so on an iPhone Home Screen app it no longer leaves a gap above Connect's tab bar. It is one rounded field, in 16px text on a phone so iOS doesn't zoom, with a round Add button inside it that appears once you type. Enter adds too, and `N` focuses it.
- Checking a to-do fills its circle and strikes its title through, then it leaves the list a moment later; uncheck it within that moment and it stays. A new to-do fades in at the top. The rows around one that leaves or arrives slide into place, and nothing animates when the page opens or another Computer is picked. Under reduced motion only the fades remain.
- Swipe a to-do to the left, or press Delete, to remove it. A row has no remove button. Swipe right from anywhere on the page to open the sidebar of Computers.
- Its sidebar opens with Connect's own gestures, so a swipe right opens it the same as in the rest of the Hub.
- It uses no other Plugin: its Contract says `uses: []`.
- Its Plugin Server declares its `todos` table, and its Version carries the table's snapshot.
- `pnpm dev` opens its Plugin UI in fake mode on three fake Computers.
