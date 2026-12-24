# @kestack/cli-platform

## 0.0.1

### Patch Changes

- [`eb1147d`](https://github.com/pkishorez/monorepo/commit/eb1147d4012a53be5b72b94c946ba557323f5e58) Thanks [@pkishorez](https://github.com/pkishorez)! - What every kestack program on a computer needs, on macOS and Linux: its own folder, downloads kept by their SHA-256, a database, running in the background, and one instance at a time. Each service has a fake, and they share one fake network.

  `CliPlatform` moves to `@kestack/cli-platform/node`, so the services' contracts and every Fake load in a page. The database Fake loads Node's SQLite only when it opens a file.

  The Connect server runs the Apps Cloud wants: it downloads each one, starts its server with a pass and a key made fresh at each start, starts it again when it ends, and forwards an App's UI to it at `/apps/<id>/`. The Connect UI sees every App and the data left behind, asks Connect to check with Cloud, and deletes data left behind. Each version of an App is kept in `apps/<id>/<version>/`, and deleted once no longer wanted. cli-platform's new `Processes` starts a Node program for both the Launcher and the Connect server, and `Downloads.getAt` puts a checked file at a name of the caller's. Folder can make, list and remove folders, and the fake network serves one host on many ports

  Published to npm, as `@kestack/cli-platform`.

- [#181](https://github.com/pkishorez/monorepo/pull/181) [`cee6f56`](https://github.com/pkishorez/monorepo/commit/cee6f566c8d69891ef09729bc7020e18a546cfae) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Run locally, each part of Connect takes its addresses only from its env: `PORT`, `CLOUD_URL` and `AUTH_URL`, with no default. The Connect UI is built with `VITE_CLOUD_URL`, Cloud's whole address or a path such as `/cloud`. The Launcher and the Connect server always listen on a free port. `KESTACK_HOME` puts a kestack program's files in a folder of your choice, so several Launchers run side by side, and the repo's `workbench.ts` describes them all.
- Updated dependencies [[`4e2ed18`](https://github.com/pkishorez/monorepo/commit/4e2ed18c7449581a24fc73e24a6de72b111c9f92), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e)]:
  - @kestack/kabuki@0.0.8
  - @kestack/std-toolkit@0.0.9
