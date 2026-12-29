---
'@kestack/connect-cloud-server': patch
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

Adding an App that is stopped on a Computer runs it again.

Cloud lists who may call each part of it: a computer's calls take only a Launcher's sign-in, and the pages' calls only the Cloud UI's website and the phone app. Computers and phones already signed in stay signed in.

An AI you use, such as Claude or Codex, may use the Apps on your computers: it connects to `/mcp`, you sign in and choose whether it may only see or also change things, and Cloud passes its calls to the computers that are online.

Cloud keeps a Local App for the one Computer it was added on: its id, name, icon, description and folder. Its code never comes to Cloud.

One Computer is primary: the first one connected, until the User chooses another.

Cloud tells each Computer how to reach the User's others, so they can use each other's Apps directly.
