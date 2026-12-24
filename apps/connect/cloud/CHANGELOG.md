# @kestack/connect-cloud

## 0.0.3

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

  The Connect UI's fake runs the real Cloud, Launcher and Connect server in the page, over a fake network, and its Scenes play the whole of Connect: signing in on the Computer and in the UI, Connect crashing and starting again, the Computer or Cloud going away, a slow network, and every start breaking. The Launcher's and the Connect server's own fakes and Scenes are gone; each program runs without Node.

  Cloud keeps one record of what a User chose, Connect and every App with the Computers it runs on, serves each App's files from R2, and tells each Computer which Apps to run

  The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. Each version of an App is kept in `apps/<id>/<version>/`, and deleted once no longer wanted. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

  The Connect UI shows Apps. An Apps tab lists every App Cloud offers, with a switch for each Computer and one for Computers added later; a change is kept by Cloud and each online Computer is told to check. An App opens on a chosen Computer in a sandboxed frame that may only run scripts, and talks to the page through `connect-ui/for-app-ui`: `About`, its own server's address and key (never the Computer's), and haptics. Each Computer shows its Apps' status, and lets you delete what an App left behind. The SDK's `NEEDS` moves to `./contract` so a browser may read it, and `AppUi` takes the sockets to open its server with. Cloud's memory bucket gives its body as a `Response` stream, so it works in jsdom too.

  Cloud's deploy publishes every App. The Alchemy Action `PublishApps` builds each `@kestack/connect-app-*`, skips a version already in R2, refuses one not higher than the latest or whose `needs` the latest Connect does not fit, and otherwise uploads `server.mjs`, `ui.mjs` and then `app.json`. A refusal publishes nothing. `dev:test` publishes through the same code. The catalog reads `app.json` with the shared manifest schema. The SDK's and Todos' READMEs say how an App is published.

  An App's id and version can no longer name a folder outside it: every part refuses any id but lowercase letters, digits and dashes, and any version but numbers between dots. Versions sort with a missing number counted as 0. `Choose` carries the revision it was made from, and Cloud refuses one made from an older read. The Connect server waits in Asking until Cloud first answers, deleting nothing before.

  An App server serves with the key of the first `Setup` it is sent, one per start, and rpc-toolkit's `route` takes its key as a string again. `WantedApps` gives each App's `needs` and where to get its `app.json` and `server.mjs`, each with its SHA-256, and the Connect server downloads both. The Connect UI reads Computers, the Catalog and the User's choice from Cloud on one 5-second timer.

- [#181](https://github.com/pkishorez/monorepo/pull/181) [`cee6f56`](https://github.com/pkishorez/monorepo/commit/cee6f566c8d69891ef09729bc7020e18a546cfae) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Run locally, each part of Connect takes its addresses only from its env: `PORT`, `CLOUD_URL` and `AUTH_URL`, with no default. The Connect UI is built with `VITE_CLOUD_URL`, Cloud's whole address or a path such as `/cloud`. The Launcher and the Connect server always listen on a free port. `KESTACK_HOME` puts a kestack program's files in a folder of your choice, so several Launchers run side by side, and the repo's `workbench.ts` describes them all.
- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`01937b1`](https://github.com/pkishorez/monorepo/commit/01937b1ed4920ffae2d05894a4f422626a535da7), [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/connect-contracts@0.0.2
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/std-toolkit@0.0.9

## 0.0.2

### Patch Changes

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/connect-contracts@0.0.1

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the one part of Connect on Cloudflare. It answers the Launcher, the Connect server and the Connect UI, each through its own contract. For now it only says what it is.
- Updated dependencies [[`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-contracts@0.0.1
  - @kestack/rpc-toolkit@0.0.7
