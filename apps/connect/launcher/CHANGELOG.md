# @kestack/connect-launcher

## 0.0.7

### Patch Changes

- [#181](https://github.com/pkishorez/monorepo/pull/181) [`cee6f56`](https://github.com/pkishorez/monorepo/commit/cee6f566c8d69891ef09729bc7020e18a546cfae) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Run locally, each part of Connect takes its addresses only from its env: `PORT`, `CLOUD_URL` and `AUTH_URL`, with no default. The Connect UI is built with `VITE_CLOUD_URL`, Cloud's whole address or a path such as `/cloud`. The Launcher and the Connect server always listen on a free port. `KESTACK_HOME` puts a kestack program's files in a folder of your choice, so several Launchers run side by side, and the repo's `workbench.ts` describes them all.

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Each part of Connect remembers the versions it was built with, asks the parts above it for theirs, and says which one must be updated when they no longer fit.

  **Minor**

  - `npx @kestack/connect` signs a computer in, downloads the Connect its User chose, and keeps it running in the background. `status` says how it is doing, and `stop` stops it.
  - A new Connect replaces the old one once it is downloaded. One that does not start is tried again, and Cloud hears why.
  - Connect makes the computer reachable through a free Cloudflare tunnel, and tells Cloud its name, version, and whether it is Online, with its address and key, or Offline, with why.
  - Cloud keeps the Connect each User chose, and one record for each of their computers, written by the Launcher and by Connect.
  - A User may stop a computer. Its Launcher then signs it out and stops Connect, and a new sign-in starts it again as the same computer.
  - The Launcher may ask Cloud for `CheckIn`, Connect may ask Cloud for `UpdateComputer`, and Connect may ask the Launcher for `GetSetup` and `CheckWithCloud`.

  The Connect UI signs in, lists your Computers from Cloud, and says hello to each online one over a WebSocket guarded by a key the Connect server makes on each start. Locally the Connect server opens no tunnel. The Todos app and the app contracts are gone.

  `CliPlatform` moves to `@kestack/cli-platform/node`, so the services' contracts and every Fake load in a page. The database Fake loads Node's SQLite only when it opens a file.

  The Connect UI's fake runs the real Cloud, Launcher and Connect server in the page, over a fake network, and its Scenes play the whole of Connect: signing in on the Computer and in the UI, Connect crashing and starting again, the Computer or Cloud going away, a slow network, and every start breaking. The Launcher's and the Connect server's own fakes and Scenes are gone; each program runs without Node.

  The Connect UI's fake world runs two Computers, each with its own Launcher, folder, sign-in and Connect server, and its Scenes play Ada signed in on both and one going away. The Launcher's fake `connectProcess` gives the Connect server only the services named in `gives`, as a computer gives a process only its network; rpc-toolkit's fake `netServices` are those services on the fake network.

  The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. Each version of an App is kept in `apps/<id>/<version>/`, and deleted once no longer wanted. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

  The Launcher and the Connect server show their Kabuki trees in DevTools when DevTools' Workbench started them, and do nothing otherwise.

## 0.0.2

### Patch Changes

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760)]:
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/connect-contracts@0.0.1

## 0.0.1

### Patch Changes

- [#174](https://github.com/pkishorez/monorepo/pull/174) [`7249798`](https://github.com/pkishorez/monorepo/commit/7249798e0dc26e707c92ee74004bff1e0e0c52c7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: the part of Connect a User installs by hand. It will sign a Computer in and keep the Connect server on it up to date. For now it only says what it is.
- Updated dependencies [[`5df30fa`](https://github.com/pkishorez/monorepo/commit/5df30fac387bc221dc17761d7a272c5988e3233b), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/connect-contracts@0.0.1
  - @kestack/rpc-toolkit@0.0.7
