# @kestack/connect-contracts

## 0.0.2

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Each part of Connect remembers the versions it was built with, asks the parts above it for theirs, and says which one must be updated when they no longer fit.

  **Minor**

  - `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
  - A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
  - Connect makes the computer reachable through a free Cloudflare tunnel, and tells Cloud its name, version, and whether it is Online, with its address and key, or Offline, with why.
  - Cloud keeps the Connect each User chose, and one record for each of their computers, written by the Launcher and by Connect.
  - A User may stop a computer. Its Launcher then signs it out and stops Connect, and a new sign-in starts it again as the same computer.
  - The Launcher may ask Cloud for `CheckIn`, Connect may ask Cloud for `UpdateComputer`, and Connect may ask the Launcher for `GetSetup` and `CheckWithCloud`.

  The Connect UI signs in, lists your Computers from Cloud, and says hello to each online one over a WebSocket guarded by a key the Connect server makes on each start. Locally the Connect server opens no tunnel. The Todos app and the app contracts are gone.

  Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App. rpc-toolkit's WebSocket `route` and `client` take the key as an Effect too, read at each socket, so a key can change without a restart.

  Cloud keeps one record of what a User chose, Connect and every App with the Computers it runs on, serves each App's files from R2, and tells each Computer which Apps to run

  The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. Each version of an App is kept in `apps/<id>/<version>/`, and deleted once no longer wanted. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

  An App's id and version can no longer name a folder outside it: every part refuses any id but lowercase letters, digits and dashes, and any version but numbers between dots. Versions sort with a missing number counted as 0. `Choose` carries the revision it was made from, and Cloud refuses one made from an older read. The Connect server waits in Asking until Cloud first answers, deleting nothing before.

  An App server serves with the key of the first `Setup` it is sent, one per start, and rpc-toolkit's `route` takes its key as a string again. `WantedApps` gives each App's `needs` and where to get its `app.json` and `server.mjs`, each with its SHA-256, and the Connect server downloads both. The Connect UI reads Computers, the Catalog and the User's choice from Cloud on one 5-second timer.

  A contract's `versions.json` is wholly generated, and no longer holds a `why`.

  A contract's address, its `PATH` or `HANDSHAKE`, is part of what is compared: a new one is a break. `generate` and `generate:check` know production's address, and `CONNECT_PRODUCTION_URL` names another.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36)]:
  - @kestack/auth-toolkit@0.0.9

## 0.0.1

### Patch Changes

- [#173](https://github.com/pkishorez/monorepo/pull/173) [`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: every contract between the parts of Connect, each open only to the part that answers and the part that asks, and each with its own version, checked against production.
