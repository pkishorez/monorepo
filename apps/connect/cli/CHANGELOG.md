# @kestack/connect

## 0.0.7

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`efe2093`](https://github.com/pkishorez/monorepo/commit/efe209305d39924cdf7acc9e2e762b59ca007dbe) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every entry ships its types: `@kestack/connect-plugin/packages`, `@kestack/connect-plugin/page` and `@kestack/connect/upload`, so a TypeScript project that imports them builds.

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `@kestack/connect` is now Connect v2, a full rewrite. The CLI, run as `ke-connect`, signs a Computer in, opens a Cloudflare tunnel, and sends its Heartbeat to Cloud (`@kestack/connect-cloud`). It runs the Plugins that Cloud lists for it, each at most once. Nothing from v1 carries over.

  **Breaking**

  - v1 is gone. Its `code`, `cloud`, `browser`, `fake`, `worker` and `dev` doors are removed.
  - The `code` Plugin that was built into v1 is removed.
  - The Cloud Connect Worker is removed. Cloud is now its own package, `@kestack/connect-cloud`.
  - `VersionGap` now lives in `@kestack/rpc-toolkit/rpc/version-gap`.
  - The package now releases on its own, not with the toolkits.
  - All of a Computer's files are in one folder, `~/.local/share/kestack/connect/<computer>/`.
  - A Plugin runs at most once on a Computer. Its data is in `plugins/<plugin>/data/` and its log in `plugins/<plugin>/plugin.log`.
  - Every Version a Plugin runs is cached once in `~/.cache/kestack/connect/packages/<hash>/`. It is removed after a day unused.
  - Nothing carries over from v1's `connections/` folders.
  - The Heartbeat goes to Cloud at `/rpc/heartbeat`. It is v6 and carries one Status per Plugin. Its answer is v5 and lists the Plugins this Computer runs by Plugin id, each Version saying whether it is `fresh`.
  - The doors are `./computer`, `./heartbeat` and `./upload`.
  - A Plugin of the User's own runs under its Plugin id, `<name>--<owner tag>`: its data folder, its Asset Refs, its calls at `/plugins/<id>/<sha256>/…`, its Plugin key, Status and place in the Directory all use it, so it never shares data with an Official Plugin of the same name.
  - Build a Plugin on `@kestack/connect-plugin`. The CLI fetches and checks its Version with `@kestack/connect-plugin/packages`.
  - Cloud's Minimum CLI is 0.0.7. An older CLI fetched single files that no longer exist.
  - The `minConnect` key in `package.json` is now `minCli`.
  - The tunnel serves the Computer API at `/rpc`.
  - It serves each Plugin at `/plugins/<plugin>/<sha256>/rpc` and `/mcp`, in place of v1's `/<plugin>/<sha256>/rpc`.
  - The Computer API's `Log` and `Restart` take `{ plugin }`, and `Statuses` gives one Status per Plugin.
  - A Plugin's Docker container is now named `ke-connect_<computer>_<plugin>`.
  - A Version's `plugin.json` names its Minimum CLI as `minCli`.

  **Minor**

  - `ke-connect upload <folder> [--force]` Uploads a Plugin built by `connect-plugin build` as a new Version of one of the User's own, up to 10 MB, and prints its id and hash. Cloud refuses one whose tables break what an earlier Version stored, with the table, entity and change; `--force` takes it anyway, starting its tables afresh on every Computer.
  - `ke-connect yours` lists the User's own Plugins, and `ke-connect delete <plugin>` deletes one after asking, or at once with `--yes`.
  - These sign in as the Computer `--name` does, `main` unless given, or with a device code, and call Cloud's Upload API at `/rpc/upload`.
  - Before a Computer first runs a fresh Version, it sets the Plugin's `plugin.db` and its `-wal`, `-shm` and `-journal` aside as `plugin.<previous hash>.db`, logging it. Its Assets stay and nothing is deleted.

  - A Version is `plugin.json` plus the files it names by sha256. It is named by its hash and the URL of the Cloud that serves it.
  - The CLI fetches an Official Plugin's Version from Cloud, checks every file, and runs its `server.mjs`.
  - The CLI runs each Plugin that Cloud lists through its Runner, as a process or in Docker.
  - Each Plugin runs as a Plugin Server on `127.0.0.1`, on a port the CLI picks.
  - A Plugin Server is given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL`, and a new `CONNECT_TOKEN` on every start.
  - The Docker Runner runs `node:24-alpine` as the User, with every capability dropped, no new privileges and a read-only root.
  - In Docker, only `/tmp` and the Plugin's data folder at `/data` can be written.
  - When Docker is not running, the Plugin is Failed with "Docker is not available".
  - A Status is one of:
    - `Preparing`.
    - `Starting`, with the Plugin's latest line.
    - `Ready`, with the line and kind it set once it listens.
    - `Failed`, with why.
    - `Stopped`.
  - A Failed Plugin waits for Restart. It is not started again on its own.
  - When a Plugin turns Ready, a success line set while starting is cleared. A warning or danger line stays.
  - The Computer API on the tunnel has `ReportNow`, `Statuses`, `Log` and `Restart`.
  - Every Plugin serves the `assets` folder in its data folder at `/plugin-assets/<computer id>/<plugin>/<file>`.
  - These Assets need no Key, work from any origin, and support byte ranges, so a video can seek.
  - The Host API, `SetStatus` and `Directory`, is answered once for every Plugin, by its token.
  - The Directory streams every Computer of the User with its tunnel URL and Key, and its Plugins with their Status and the URLs of their API and MCP.
  - A Version whose Minimum CLI is newer than this CLI is not run.
  - The CLI exits with code 75 when Cloud finds it older than its Minimum CLI.
  - The commands are `serve [name]`, `list`, the new `stop`, and `remove <name>`.
  - `remove <name>` keeps the Plugins' data in `plugins/` unless you pass `--delete-data`.
  - A Plugin UI calls Plugins with a plugin key, `<plugin>.<mac>`, made from the Computer's Key, never with the Key itself. The current Key's and the previous one's are taken.
  - A plugin key opens `/plugins/<plugin>/<sha256>/rpc` and `/mcp`, over HTTP or a WebSocket, of its own Plugin and of each Plugin its `plugin.json` `uses`. It never opens the Computer API.
  - Every call the tunnel passes to a Plugin names its caller in `ke-connect-caller`: the Plugin of a plugin key, or `connect` for the Key. A `ke-connect-caller` the caller sent is dropped.
  - `/plugins/<plugin>/<sha256>/http/*` reaches that Plugin's `/http/*` with no Key, from any origin, with any method, streamed both ways and over a WebSocket. The Plugin decides who it answers.
  - The tunnel's CORS answers let a Plugin UI send `traceparent`, `tracestate` and `b3` beside its key.
  - Before it runs any Plugin, the CLI moves Plugin data from the earlier one-folder-per-Instance layout once: each entry of `plugins/<plugin>/default/` moves up into `plugins/<plugin>/`, unless something of that name is already there. `default/` goes once it is empty. Nothing is deleted. Any other old folder is left alone, with a warning in the log.

  **Patch**

  - When cloudflared cannot open the tunnel, the log now gives its reason, not only its exit code.
  - A rate limit (429) from Cloudflare's quick tunnels is now explained in plain words. It is retried every two minutes instead of every five seconds.
  - The CLI checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server checks the token on each call, in constant time. The time no longer depends on how much of the token matches.
  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source. The monorepo runs it from `src` with no build step.
  - `pnpm dev` runs the CLI against fakes of every Service.
  - `dev:real` runs a real Computer against this branch's Cloud. It keeps its data in `KE_CONNECT_DEV_HOME` when that is set.
  - In the monorepo, `pnpm dev:pr` from `apps/connect/dev` connects this machine to a pull request's own Connect.
  - At start, `serve` deletes what older versions kept in the cache. A file still in use no longer stops `serve`: it is left, with a warning, for a later start.
  - The log and messages say CLI, Cloud and Hub, the words Connect now uses.

- Updated dependencies [[`2c5882e`](https://github.com/pkishorez/monorepo/commit/2c5882e4ea195c5078a37b23d11893d3389550b9), [`88e5b16`](https://github.com/pkishorez/monorepo/commit/88e5b16685ccb2024675724e013cf73d568569c2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`efe2093`](https://github.com/pkishorez/monorepo/commit/efe209305d39924cdf7acc9e2e762b59ca007dbe), [`c6b681c`](https://github.com/pkishorez/monorepo/commit/c6b681cb3a42c21e4065932385fc494496a7eb45), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
  - @kestack/connect-plugin@0.0.7
  - @kestack/kabuki@0.0.6
  - @kestack/rpc-toolkit@0.0.7
  - @kestack/std-toolkit@0.0.7

## 0.0.6

### Patch Changes

- [#104](https://github.com/pkishorez/monorepo/pull/104) [`b8eac00`](https://github.com/pkishorez/monorepo/commit/b8eac00499dc3920c3cce10db1187537d459b45b) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Session in a git Project starts on the branch you pick.

  **New**

  - If that branch is checked out somewhere, the Session runs there. If not, the Project's folder switches to it, or the Session gets a new Worktree on its own `ke-code/` branch, named after its first Title.
  - The code Plugin lists a Project's branches and streams each step of a start.
  - A start whose git step or Agent fails (`HarnessFailed`) keeps nothing: no Session, no messages, and no Worktree or branch made for it while that branch has no commits of its own.
  - cli-platform: every Plugin gets a shared folder that outlives a Connection (`pluginShared`). New Worktrees live there.

  **Known limits**

  - A Project with no commits starts on its current branch and can't make a Worktree yet.
  - If Connect stops between a new Session's first message and its save, that message is left without a Session.

- [#105](https://github.com/pkishorez/monorepo/pull/105) [`eb52902`](https://github.com/pkishorez/monorepo/commit/eb5290287ce446387bececbce96c5002d41a3165) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Images a tool returns, such as a file the agent reads, now come through whole instead of as `[image]`. A `toolResult` Part carries them in `images` (media type and base64 data), and its `output` is just the text.

## 0.0.5

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`5c6af01`](https://github.com/pkishorez/monorepo/commit/5c6af010e18f3f7d371f9c1dbde2724e7502170f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The code Plugin streams each Session's Agent Questions (`agentQuestions`) and answers them (`answerQuestion`, null to decline). Questions live only while their Turn runs. Answering one no longer asked fails with `QuestionNotAsked`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`7a091d0`](https://github.com/pkishorez/monorepo/commit/7a091d08674679b9989b0ec45d332a7e15561325) Thanks [@kishorenuma](https://github.com/kishorenuma)! - - `@kestack/cli-platform`: `Downloads.use(key)` marks an entry used, so a running Plugin's file is never pruned.
  - `ke-connect serve` deletes downloads unused for 30 days. cloudflared is pinned to 2026.10.3.
  - A deploy ships the code Plugin to R2, and Cloud Connect serves it at `/plugins/<name>/<sha256>.mjs`.
  - Code shows when a Connection's Plugin is updating or stopped, and when `ke-connect` needs an update.
  - The dev script runs `ke-connect` as `dev-<branch>` and removes Connections of deleted branches.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`278b105`](https://github.com/pkishorez/monorepo/commit/278b1054fcc9b53036a7df5b44fe90c21dbde480) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every Plugin runs at a Release Cloud Connect names, and Code calls it at the Release it was built with.

  **Breaking:** ke-connect, Cloud Connect and Code must update together; nothing reads data from earlier releases. Update with `npm i -g @kestack/connect@latest`, and delete an old `code.db`.

  - Each Plugin is served only at `/<plugin>/<sha256>/rpc`; another Release gets close code 4409, `PLUGIN_MISMATCH`.
  - A Connection older than the Minimum Connect stops and says how to update. It starts its Plugins at the last wanted Releases while Cloud Connect is down.
  - A Connection that signed in before starts while Cloud Connect is down.
  - Cloud Connect has its own export, `@kestack/connect/cloud`; those names left `@kestack/connect/code`.
  - `pnpm release:plugin` builds a Plugin and adds it to its Release Log.
  - `@kestack/cli-platform`: `Downloads.fetch` takes `file:` URLs. A new Plugin process starts only after the old one exits. Of many `single` claims at once, exactly one wins.
  - `@kestack/auth-toolkit`: a Device's `url` may be an Effect, so it follows an Auth Worker that moves.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`24a8b63`](https://github.com/pkishorez/monorepo/commit/24a8b633b253a97a228f3072c4a337b2a1ca2d9a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `ke-connect` runs the code Plugin as its own process, downloaded at the version Cloud Connect names.

  - Breaking: `ke-connect serve [name]` runs the Connection `name` (default `main`) in its own folders. `list` shows every Connection; `remove <name>` replaces `logout`. `--name` and `--branch` are gone.
  - Breaking: a Connection belongs to the Cloud Connect it first signed in to.
  - Breaking: the `./connection` export is gone.
  - `pnpm build:plugin` bundles the code Plugin into one file.
  - `@kestack/cli-platform`: new `./plugins/contract`, safe in a browser or Worker.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`8b4ff10`](https://github.com/pkishorez/monorepo/commit/8b4ff102bf78eb9bf94125e59b9657baafe0f19e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every value Connect's RPC sends is an ESchema, so a newer side reads an older one.

  - `@kestack/std-toolkit`: an ESchema reads and migrates any known version, and fails a newer one with `OutdatedVersion`. New `eschemaOf`, and `OnOutdated` in `./replica`.
  - `@kestack/connect`: breaking: wire types are ESchemas; use `X.schema` for an Effect Schema. Calls fail with `VersionGap` when the two sides' versions don't match.
  - `@kestack/web-platform`: new `updateToNewest` in `./pwa`.
  - Code reloads to its newest build when it reads something newer, and says when a Connection is too old.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`68843e3`](https://github.com/pkishorez/monorepo/commit/68843e3f088acd0c41e6a908db5cb62a0f12b5ca) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Renames: a Machine is now a Connection, an App Group a Plugin, and a socket's status its Link.

  - Breaking: every `Machine*` name is `Connection*`, and `machineId` is `connectionId`.
  - Breaking: socket `connection` status is `link` (`linking`, `linked`, `relinking`).
  - Breaking: `AppGroup`, `codeGroup` and `groups` are `Plugin`, `codePlugin` and `plugins`.
  - Breaking: every Connection signs in and registers again.
  - Code's routes are `/c/:connectionId/…`, and its saved Connection list starts empty.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`9c24367`](https://github.com/pkishorez/monorepo/commit/9c24367342016ecf170e68c608bc2f4c9f3fc10a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `ke-connect` installs as one minified file with no dependencies, so it never pulls in mismatched kestack packages. The npm package is only the CLI: the code Plugin, which Connect downloads, and the library exports are left out.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Connection is named by its host name up to the first dot: `Ada-MacBook.local` is `Ada-MacBook`.

- [#93](https://github.com/pkishorez/monorepo/pull/93) [`a07846e`](https://github.com/pkishorez/monorepo/commit/a07846ede022c228ebf6c903fa2d6a9ec651e0d9) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Project says whether its folder exists: `folder` is `'present'` or `'missing'`. The Connection checks at start, every minute, and when a Turn fails.

- [#93](https://github.com/pkishorez/monorepo/pull/93) [`dd5157e`](https://github.com/pkishorez/monorepo/commit/dd5157e1e68f234964d00e9f246439ddb7f6b65c) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Removing a Project now deletes its Sessions too, stopping one that runs. The first start of this Connect deletes the Sessions that earlier removals left behind.

- [#93](https://github.com/pkishorez/monorepo/pull/93) [`c0a5d29`](https://github.com/pkishorez/monorepo/commit/c0a5d290563061ef77b14981674a76f55b697667) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Each `HarnessAccountInfo` has `resolvedConfigFolder`, the config folder it really runs with, beside the `configFolder` the user set. A Default Account with none set, on a Machine whose Connect was started with `CLAUDE_CONFIG_DIR` or `CODEX_HOME`, now says that folder, and that the environment chose it, where it said `~/.claude` or `~/.codex`. What runs does not change.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`2b38583`](https://github.com/pkishorez/monorepo/commit/2b385836246f56ef3e95479760b734534b2930a2) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Turn cut off by Connect stopping is resumed once when Connect starts again.

  - The `turnStarted` Part carries `resumed: true`; `MessageSchema` is at v2, and v1 reads unchanged.
  - The Store's `lastRaw` is `lastTurn`.
  - Code shows "Resumed after Connect restarted".

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`139011f`](https://github.com/pkishorez/monorepo/commit/139011fe37d4cb1960fb30091f42308cf56e0dd2) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Two `ke-connect serve` of one Connection at once: only one signs in; the other says it is already running. A Device sign-in gives up as soon as its Auth Worker moves.

- [`b05ad32`](https://github.com/pkishorez/monorepo/commit/b05ad32c969f6f369b364f72eb50b9c42ae26eb0) Thanks [@pkishorez](https://github.com/pkishorez)! - `startSession` takes an optional `id`, a ULID chosen by the App so it knows the new Session before the answer comes. The Machine starts the Session under it; asked again with one of the same Project's, it starts nothing and answers with that Session as it is now, so a start asked twice never makes two. An id that is no ULID, or is another Project's Session's, is not used: the Machine chooses one, as it does without one.

## 0.0.4

### Patch Changes

- [#92](https://github.com/pkishorez/monorepo/pull/92) [`3bfd2c8`](https://github.com/pkishorez/monorepo/commit/3bfd2c82dfb21a7819b1c724cd1a32fb55092003) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Machine runs the agents installed on it, and keeps Harness Accounts: each agent's Default Account, and any other login the user adds, such as a second Claude for work.

  - Breaking: `harnessBinaries` and `setHarnessBinary` are `harnessAccounts`, `saveHarnessAccount` and `removeHarnessAccount`; an account has a name, a binary and a config folder.
  - Breaking: `harnesses` lists one entry per Harness Account: its `account` id, its `harness` (was `name`) and the account's `name` (was `label`); `startSession`, `models` and `skills` take `account` instead of `harness`, and `UnknownHarness` is `UnknownAccount`.
  - A Session runs, forks and is asked as the account it started with; Sessions stored before run as their harness's Default Account, and a Harness Binary set before is that account's.
  - A first `npx @kestack/connect` downloads about 650 MB less: no bundled Claude Code, Codex or speech runtime.

- [#91](https://github.com/pkishorez/monorepo/pull/91) [`2642a80`](https://github.com/pkishorez/monorepo/commit/2642a80efb0ca75b2f2698f739914525de95f98e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `pnpm dev` signs in with auth-toolkit's Fake everywhere, through the `kestack-fake-auth` export condition, and serves every backend on the site's own origin at `/rpc-<name>`, so one tunnel reaches the whole app; `pnpm dev:real` keeps the Auth Worker. A Fake Account's email must be at `kestack.test`, and `fakeGuard` makes the User from it again. The Web Platform fails any build that carries the Fake, and its `backend` gives a Worker's build the same switch.
- Updated dependencies [[`3bfd2c8`](https://github.com/pkishorez/monorepo/commit/3bfd2c82dfb21a7819b1c724cd1a32fb55092003), [`2642a80`](https://github.com/pkishorez/monorepo/commit/2642a80efb0ca75b2f2698f739914525de95f98e)]:
  - @kestack/ai-toolkit@0.0.4
  - @kestack/auth-toolkit@0.0.4
  - @kestack/rpc-toolkit@0.0.4
  - @kestack/std-toolkit@0.0.4
  - @kestack/kabuki@0.0.3

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New package: Connect, the program on a computer that serves Code, and Cloud Connect, which lists a User's Machines.

  - `ke-connect serve` and `ke-connect logout` run and forget the Machine; its files live in XDG folders, moved once from `~/.ai-toolkit`.
  - Doors: `machine`, `code` (what Code's browser imports, over the `ke-connect` subprotocol), `worker` (Cloud Connect) and `dev`.
  - `dev` runs one Connect per branch, shared by every App's `pnpm dev`, and stops once the last App lets go.

- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - @kestack/ai-toolkit@0.0.3
  - @kestack/auth-toolkit@0.0.3
  - @kestack/kabuki@0.0.3
  - @kestack/rpc-toolkit@0.0.3
  - @kestack/std-toolkit@0.0.3
