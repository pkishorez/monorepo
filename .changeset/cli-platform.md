---
'@kestack/cli-platform': patch
---

What every kestack program on a computer needs, on macOS and Linux: its own folder, downloads kept by their SHA-256, a database, running in the background, and one instance at a time. Each service has a fake, and they share one fake network.

`CliPlatform` moves to `@kestack/cli-platform/node`, so the services' contracts and every Fake load in a page. The database Fake loads Node's SQLite only when it opens a file.

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

Published to npm, as `@kestack/cli-platform`.

A background program runs on Node 24.24.0, with its fixes since 24.18.0.

The Fake of `Processes` takes `otherwise`: what runs for a program whose name it was not given.
