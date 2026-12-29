---
'@kestack/connect-server': patch
---

Each part of Connect remembers the versions it was built with, asks the parts above it for theirs, and says which one must be updated when they no longer fit.

**Minor**

- `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
- A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
- Connect makes the computer reachable through a free Cloudflare tunnel, and tells Cloud which one it is, and whether it is Online, with its address and key, or Offline, with why.
- Cloud keeps one record for each computer, written by the Launcher and by Connect.
- A User may stop a computer and start it again from Connect. It stays signed in.
- The Launcher may ask Cloud for `Computer.CheckIn`, Connect may ask Cloud for its own `Computer.CheckIn`, and Connect may ask the Launcher for `Setup.Get` and `Cloud.Check`.

The Connect UI's fake runs the real Cloud, Launcher and Connect server in the page, over a fake network, and its Scenes play the whole of Connect: signing in on the Computer and in the UI, Connect crashing and starting again, the Computer or Cloud going away, a slow network, and every start breaking. The Launcher's and the Connect server's own fakes and Scenes are gone; each program runs without Node.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

An App server serves with the key of the first `Setup` it is sent, one per start.

An App download that keeps failing keeps trying at the longest wait, instead of stopping once the wait stops growing. An App stopped and run again while the Connect server runs numbers its starts on from the last one, so a pass is never given twice.

The Connect server shows its Kabuki tree in DevTools when DevTools' Workbench started its Launcher, and does nothing otherwise.

One address, `/mcp`, gives the tools of every App that runs on the Computer to whoever has its key, and passes each call on to its App.

Apps remembered twice no longer stop Connect from starting.

Local Apps: an App of your own, in a folder on one of your Computers. **Add**, then **From a folder**, builds it there and runs it beside the others, with an id, data, a tab and tools of its own. **Reload** builds it again and restarts it, in the App and in its tile, while the last good build keeps running, also when a build fails. It shows what went wrong, how long each build and restart took, and how large it is.

It builds an App by its own command, else its `build` script with the folder's package manager, else the SDK with the Node Connect runs on. It never installs anything, and never changes the folder.

The agents on a Computer: open a Computer to see its Claude and Codex accounts, who is signed in to each, and what to do when nobody is. Each has a name, a home folder, a model and how much it thinks, and one is used first. Another account is added by picking its home folder.

The Assistant: ask for anything in a chat, and Claude or Codex on one of your Computers does it, also while Connect is closed. A chat goes on from any device, can be stopped, renamed and removed with Undo, and shows what the agent does and asks. Each Computer has chats of its own, and the Assistant opens on the one you choose.

Each word of an agent is kept in `connect.sqlite` before anyone sees it, so a chat survives a crash.

A chat uses the Apps on all your Computers: it adds, reads and changes what you ask, and says when a Computer is away. Choose which Apps a chat may use, in the chat or before it begins. It asks before it deletes anything in an App, and before it uses an App you switched off.

The Assistant does things by itself: say “every Monday at 9, clean up my todos”, say yes, and it does so in that chat. Pause, change or remove what is scheduled under **Scheduled**. A Computer that was asleep does it once when it wakes, and says it was late. What is scheduled goes on when its chat is removed, in a new one. Tell it something to remember, or write it under **Memory**, and every chat on that Computer knows it.

An App that is still starting is waited for, so an AI no longer misses the tools of an App just added.

The Assistant shows things of your Apps as cards. Press one, and the App opens on it, on the Computer it is on; close it, and you are back in the chat. One that is gone, or on a Computer that is away, says so.
