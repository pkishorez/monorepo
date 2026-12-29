---
'@kestack/connect': patch
---

Each part of Connect remembers the versions it was built with, asks the parts above it for theirs, and says which one must be updated when they no longer fit.

**Minor**

- `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
- A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
- Connect makes the computer reachable through a free Cloudflare tunnel, and tells Cloud which one it is, and whether it is Online, with its address and key, or Offline, with why.
- Cloud keeps one record for each computer, written by the Launcher and by Connect.
- A User may stop a computer and start it again from Connect. It stays signed in.
- The Launcher may ask Cloud for `Computer.CheckIn`, Connect may ask Cloud for its own `Computer.CheckIn`, and Connect may ask the Launcher for `Setup.Get` and `Cloud.Check`.

`CliPlatform` moves to `@kestack/cli-platform/node`, so the services' contracts and every Fake load in a page. The database Fake loads Node's SQLite only when it opens a file.

The Connect UI's fake runs the real Cloud, Launcher and Connect server in the page, over a fake network, and its Scenes play the whole of Connect: signing in on the Computer and in the UI, Connect crashing and starting again, the Computer or Cloud going away, a slow network, and every start breaking. The Launcher's and the Connect server's own fakes and Scenes are gone; each program runs without Node.

The Connect UI's fake world runs two Computers, each with its own Launcher, folder, sign-in and Connect server, and its Scenes play Ada signed in on both and one going away. The Launcher's fake `connectProcess` gives the Connect server only the services named in `gives`, as a computer gives a process only its network; rpc-toolkit's fake `netServices` are those services on the fake network.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

The Launcher and the Connect server show their Kabuki trees in DevTools when DevTools' Workbench started them, and do nothing otherwise.

The agents on a Computer: open a Computer to see its Claude and Codex accounts, who is signed in to each, and what to do when nobody is. Each has a name, a home folder, a model and how much it thinks, and one is used first. Another account is added by picking its home folder.

A chat uses the Apps on all your Computers: it adds, reads and changes what you ask, and says when a Computer is away. Choose which Apps a chat may use, in the chat or before it begins. It asks before it deletes anything in an App, and before it uses an App you switched off.

The Assistant does things by itself: say “every Monday at 9, clean up my todos”, say yes, and it does so in that chat. Pause, change or remove what is scheduled under **Scheduled**. A Computer that was asleep does it once when it wakes, and says it was late. What is scheduled goes on when its chat is removed, in a new one. Tell it something to remember, or write it under **Memory**, and every chat on that Computer knows it.

The Assistant shows things of your Apps as cards. Press one, and the App opens on it, on the Computer it is on; close it, and you are back in the chat. One that is gone, or on a Computer that is away, says so.

After Connect starts again on a Computer, its agents, chats and schedules are up to date within seconds, and no longer after up to half a minute.

When Cloud can’t be reached, the Assistant says so, with **Try again**. Before, it said to connect a Computer, as if there were none.
