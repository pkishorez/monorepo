---
'@kestack/cli-platform': patch
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-contracts': patch
'@kestack/connect-server': patch
'@kestack/connect-ui': patch
'@kestack/rpc-toolkit': patch
---

The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. Each version of an App is kept in `apps/<id>/<version>/`, and deleted once no longer wanted. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports
