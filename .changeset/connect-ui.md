---
'@kestack/connect-cloud-ui': patch
---

Each part of Connect remembers the versions it was built with, asks the parts above it for theirs, and says which one must be updated when they no longer fit.

The Connect UI's fake runs the real Cloud, Launcher and Connect server in the page, over a fake network, and its Scenes play the whole of Connect: signing in on the Computer and in the UI, Connect crashing and starting again, the Computer or Cloud going away, a slow network, and every start breaking. The Launcher's and the Connect server's own fakes and Scenes are gone; each program runs without Node.

The Connect UI's fake world runs two Computers, each with its own Launcher, folder, sign-in and Connect server, and its Scenes play Ada signed in on both and one going away. The Launcher's fake `connectProcess` gives the Connect server only the services named in `gives`, as a computer gives a process only its network; rpc-toolkit's fake `netServices` are those services on the fake network.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

An App server serves with the key of the first `Setup` it is sent, one per start.

The Cloud UI's home is one clean list of Computers and one of Apps, each ending in a full row that adds one. Pull it down to reload. Settings, behind the gear, has the theme, which every open App follows at once, the account, and Connect's version. The avatar is web-platform's account switcher: add accounts, switch between them, and sign out of one or of all; signing out deletes what this device kept for the accounts that left, and nothing of the others.

Connect's tabs are a rounded capsule whose pill can be dragged. Settings opens from the account menu. Each Computer is a card with the Apps it runs in a row that scrolls sideways. Connect and every App open the same drawer from their title, with their Computers and an About section.

How Cloud is doing is said in the line under the title. Any other message fades in and the page glides to make room, so nothing jumps.

Connect and its Apps open in one step: what this device remembers is simply there, with no loading screens before it. An App’s title shows at once, where it stays. Only a wait past half a second says that something is loading.

Safari no longer flashes white as an App opens in a dark theme, and the App fades in over its title once it has drawn. Connect keeps an open App above the keyboard.

Updating is one step: Connect says “Updating…” until it is done, and the page reloads only once it has the new Connect, so it opens at once.

Computers shows each Computer with how it is, a tile for each of its Apps, one more to add an App, and the rest behind “⋯”, all on one page. Removing an App happens at once, with Undo, and keeps its data. The page of an App, with its switches, is gone.

An App's update shows on that App, with a dot on its tab and **Update** in its About, and Connect's only in Connect's About. Under **Connect** it says how many Computers are connected. Pressing the tab of the App you are in no longer leaves it.

The About of Connect and of every App says whether it is up to date and when it was released, with **Check for updates**.

An App removed on one device leaves the others at once, with everything it kept there. A device whose network comes back is connected again at once, not after 5 seconds.

A reload brings the newest version of the page once it is downloaded. Before, an older one stayed until every tab was closed.

Connect is calmer. A Computer that is online has a small green dot beside its name, and only what is not well says so in words. An update is one amber dot on its tab and a small button in its drawer, where "Open" stays the main one. Red is kept for what failed.

An App that could not be added or removed is explained on the Computers tab, also when another tab was open by then.

Where Cloud waits for a first Computer, the title and the page share one column.

Local Apps: an App of your own, in a folder on one of your Computers. **Add**, then **From a folder**, builds it there and runs it beside the others, with an id, data, a tab and tools of its own. **Reload** builds it again and restarts it, in the App and in its tile, while the last good build keeps running, also when a build fails. It shows what went wrong, how long each build and restart took, and how large it is.

The calls to Cloud and to a Computer read the same as their contracts, one file for each Thing.

The agents on a Computer: open a Computer to see its Claude and Codex accounts, who is signed in to each, and what to do when nobody is. Each has a name, a home folder, a model and how much it thinks, and one is used first. Another account is added by picking its home folder.

The Assistant: ask for anything in a chat, and Claude or Codex on one of your Computers does it, also while Connect is closed. A chat goes on from any device, can be stopped, renamed and removed with Undo, and shows what the agent does and asks. Each Computer has chats of its own, and the Assistant opens on the one you choose.

A chat uses the Apps on all your Computers: it adds, reads and changes what you ask, and says when a Computer is away. Choose which Apps a chat may use, in the chat or before it begins. It asks before it deletes anything in an App, and before it uses an App you switched off.

The Assistant does things by itself: say “every Monday at 9, clean up my todos”, say yes, and it does so in that chat. Pause, change or remove what is scheduled under **Scheduled**. A Computer that was asleep does it once when it wakes, and says it was late. What is scheduled goes on when its chat is removed, in a new one. Tell it something to remember, or write it under **Memory**, and every chat on that Computer knows it.

The Assistant shows things of your Apps as cards. Press one, and the App opens on it, on the Computer it is on; close it, and you are back in the chat. One that is gone, or on a Computer that is away, says so.

After Connect starts again on a Computer, its agents, chats and schedules are up to date within seconds, and no longer after up to half a minute.

When Cloud can’t be reached, the Assistant says so, with **Try again**. Before, it said to connect a Computer, as if there were none.
