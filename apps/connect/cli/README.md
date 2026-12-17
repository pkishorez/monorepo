# @kestack/connect

Connects a computer to the cloud so its User reaches it from anywhere: ke-connect signs in, opens a Cloudflare tunnel, reports its Heartbeat and runs the Plugins Cloud lists for it

## Big picture

The CLI, run as `ke-connect`, is a tree of Kabuki Actors, Cli with Tunnel, Plugins and each Plugin, Agents, and Chats and each Chat, over Services that each have a contract, a real Layer and a fake. The story, the tree of States and Messages, the Model and the words are in [CONTEXT.md](CONTEXT.md). Cloud is its own package, [`@kestack/connect-cloud`](../cloud/README.md): the CLI sends it the Heartbeat from [`@kestack/connect-cloud-contract/heartbeat`](../contracts/cloud/README.md), and its answer lists the Plugins this Computer runs, each at most once, with its source and a Credential ([ADR 0037](../docs/adr/0037-a-plugin-runs-once-on-a-computer.md), [ADR 0041](../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)).

A Plugin runs from a Release ([ADR 0044](../docs/adr/0044-plugins-are-published-as-github-releases.md)). An official Plugin's is the one Cloud lists in its answer, with where to download it and the hash of its files: the `releases` Service downloads it once, refuses it when its files are not that hash, and keeps it by the first 12 characters of the hash. From GitHub, the `releases` Service takes the newest release tagged `<plugin>@<semver>` with the asset `<plugin>-<version>.tgz`, asking each repo at most every ten minutes with its ETag; from a local folder it builds it, as `ke-connect build` does, as `local-<content hash>`. Each is checked with `@kestack/connect-plugin-contract/package` and kept in `~/.cache/kestack/connect/packages/<plugin>/<version>/`. Before it takes a newer Release, the CLI compares its `tables.json` with the ones it kept beside the Plugin's data; one that would break the stored data is held, with a line saying why, until the User forces it, which sets the old database aside and deletes nothing ([ADR 0040](../docs/adr/0040-a-version-carries-its-tables-and-a-forced-one-starts-afresh.md)).

Each Plugin is a Plugin Server started by a Runner, the User's pick of Process or Docker ([ADR 0021](../docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md)). Process runs `node <release>/server.mjs` on `127.0.0.1` and a free port. Docker runs `docker run --rm --init` in `node:24-alpine` as the User's uid and gid, with every capability dropped, no new privileges and a read-only root, the Release mounted read-only and the Plugin's data folder at `/data`. Both give it `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_COMPUTER`, `CONNECT_URL`, `CONNECT_TOKEN` and `CONNECT_CREDENTIAL`. The Host API, `SetStatus` and `Credential`, is answered once over HTTP, knowing each Plugin by its token.

The local server behind the tunnel answers only calls the Worker signed with the Computer Key in `ke-connect-forward`, the current Key or the one before it, for 60 seconds; anything else but `/health` gets 401. `/plugins/<plugin>/ui/*` is served from the Release, with byte ranges; `/plugins/<plugin>/rpc`, `/mcp` and `/files/*` stream to the Plugin Server with its `connect-token`. Everything of one Computer is in `~/.local/share/kestack/connect/<computer>/` ([ADR 0023](../docs/adr/0023-one-folder-per-computer.md)).

It speaks to the rest of Connect only through the Cloud and Plugin contracts, [`@kestack/connect-cloud-contract`](../contracts/cloud/README.md) and [`@kestack/connect-plugin-contract`](../contracts/plugin/README.md).

What npm installs is only the **Launcher**, `bin/ke-connect.mjs` and `src/launcher/`: plain Node, with no dependencies. The CLI's code ships as a **Runtime** with Cloud's deploy, beside the Official Plugins ([ADR 0069](../docs/adr/0069-contracts-are-snapshots-and-updates-are-asked-for.md)). The Runtime is one bundled file with every dependency it can hold, about 750 kB archived. It leaves to `npm ci` only what cannot be bundled: `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite` and `tailwindcss`, which ship native code and which `build` resolves at run time; `@opencode/sdk`, whose server loads its own workers, WebAssembly and native modules from beside its files; and `cloudflared`, which reads its own folder when it loads. That is about 480 MB, 400 MB of it `@opencode/sdk`. The Claude Agent SDK is bundled, so the Claude Code binary its platform package carries is never installed. At each start the Launcher:

1. Asks Cloud, `--cloud` or `KE_CONNECT_CLOUD` or the package's default, for the newest Runtime at `GET /rpc/cli/latest`, waiting at most 3 seconds. The answer, `{ version, generations, url, sha256 }`, never changes.
2. Downloads one it has not kept, refuses it unless its bytes have that sha256, unpacks it with the system's `tar` and has `npm ci` install what it names beside it, exactly as the lockfile in its archive pins it, into `~/.cache/kestack/connect/runtimes/<first 12 of the sha256>/`. Offline, it takes the one it ran last.
3. Writes which one the Computer runs, `--name` or `KE_CONNECT_NAME` picking it, in `~/.cache/kestack/connect/current/<name>.json` as `{ runtime, previous }`, and runs it with every argument, the terminal, signals and the exit code passed through. The Computer's own folder is untouched.
4. When the Runtime exits with 75, it starts the newest one Cloud names, or the same one again when none is newer; past three restarts in a minute it stops and says why. A Runtime says it is ready once its code has loaded and, for `ke-connect`, its Computer has started, so a stop it chooses after that, such as being removed, never counts against it. When a new Runtime fails before it says it is ready, it runs the one before instead (one stopped by a signal, such as Ctrl-C, is kept), unless Cloud's Generations no longer match that one's: then it says why and stops. Once a new one is ready, it deletes every Runtime no Computer runs, would go back to, or is still running from.

## Install

```sh
npx @kestack/connect@latest
```

Or `npm install -g @kestack/connect` for `ke-connect` on the path. It needs Node 24 or newer, npm and `tar`, and no peer dependencies. A ke-connect from before the Launcher moves to it once, with `npm i -g @kestack/connect@latest`; after that, the Runtime updates without npm.

## Exports

The published package exports nothing but its `package.json`; these two are for this repository.

### `@kestack/connect`

| Export | What it does                                                                      |
| ------ | --------------------------------------------------------------------------------- |
| `main` | Runs `ke-connect` on `process.argv`, as `bin/ke-connect.mjs` and each Runtime do. |

### `@kestack/connect/testing`

| Export          | What it does                                                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `startComputer` | Starts a real Computer in this process against a Cloud you name: the Cli Actor and its real Services, with the Tunnel, `fetch` and folders handed in. |
| `buildFolder`   | Builds a Plugin's folder into its Package, as `ke-connect build` does, and gives where it went.                                                       |
| `CLI_VERSION`   | The CLI version a test Computer reports.                                                                                                              |

## Usage

### Run it

```sh
pnpm -F @kestack/connect dev
pnpm -F connect-dev dev:real
```

- `dev` runs the Cli on a fake world of every Service: no network, no sign-in. Pick `ke-connect-fakes` in DevTools; the `heartbeat` Fake turns Plugins on and off, the `releases` Fake publishes new Releases, breaking ones too, the `store` Fake forces an update, and the `runner` Fake crashes Plugins or stops Docker.
- `pnpm -F connect-dev dev:real` runs this branch's Cloud and, once it answers, the Computer `dev` with every real Service against it. `pnpm -F @kestack/connect dev:real` runs only the Computer, against a Cloud already running.
- `dev:real` keeps the Computer's folder, and the cache, in `apps/connect/dev/.dev/`, never in the folders a Computer of the User's own uses.
- Both attach to the DevTools at `KE_DEVTOOLS`, `http://127.0.0.1:14400` unless set.

To run it as it ships:

```sh
pnpm -F @kestack/connect build
node apps/connect/cli/bin/ke-connect.mjs --cloud https://connect.kishore.app
node apps/connect/cli/bin/ke-connect.mjs add ./apps/connect/plugins/todos
node apps/connect/cli/bin/ke-connect.mjs plugins
```

| Command                                            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ke-connect`                                       | Runs this machine as a Computer, `main` unless `--name` says another; a second run of the same name only says where the first runs.                                                                                                                                                                                                                                                                                                                                                              |
| `ke-connect stop`                                  | Stops a running Computer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `ke-connect list`                                  | Lists the Computers on this machine: whether each runs, its address and its last start.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ke-connect forget`                                | Stops a Computer, removes it from Cloud, signs it out and deletes its files; `plugins/`, its Plugins' data, is kept.                                                                                                                                                                                                                                                                                                                                                                             |
| `ke-connect add <source>`                          | Adds a Plugin to your Plugin list. From `github.com/<owner>/<repo>#<plugin>`, every Computer of yours runs it. From a folder, an app of your own named `local-<name>`, kept as its absolute path, only this Computer runs it.                                                                                                                                                                                                                                                                    |
| `ke-connect remove <plugin>`                       | Removes a Plugin from your list; every Computer stops it and keeps its data. `--delete-data` then deletes this Computer's `plugins/<plugin>/`, after asking.                                                                                                                                                                                                                                                                                                                                     |
| `ke-connect plugins`                               | Shows your Plugin list, and for each how it runs on this Computer: its Status, its Version, a held update and a forced one.                                                                                                                                                                                                                                                                                                                                                                      |
| `ke-connect update <plugin> --force`               | Takes the newest Release even though its tables cannot read the data kept here: says what is set aside, asks, then the Computer renames the database beside it.                                                                                                                                                                                                                                                                                                                                  |
| `ke-connect build [folder] [--tgz]`                | Builds a Plugin's folder into its Package in `dist/package/`; with `--tgz`, also packs it as `dist/<plugin>-<version>.tgz`, the asset of its Release.                                                                                                                                                                                                                                                                                                                                            |
| `ke-connect check [folder]`                        | Checks a Plugin before a Release: its types, its tests, a build, and its tables against the last build, or else the newest Release its `repository` names.                                                                                                                                                                                                                                                                                                                                       |
| `ke-connect release [folder] -m <note>`            | Builds a Plugin and logs the hash of its Package, with the note and the day, as the newest entry of its `releases.json`; changes nothing when it is that already. `--check` writes nothing and fails when it is not.                                                                                                                                                                                                                                                                             |
| `ke-connect releases <plugins-folder> --out <dir>` | Builds every Plugin in a folder, leaving out any `local-` one, and writes each one's asset, `<plugin>-<version>.tgz`, and a `releases.json` listing them, for a Cloud to serve: from `--base-url <url>`, or from the GitHub releases of `--github <owner>/<repo>`. `--require-logged` fails, writing nothing, when a Plugin is not the newest entry of its own `releases.json`. `--cli <folder>` builds ke-connect's Runtime from that folder too, as `ke-connect-<version>.tgz` and `cli.json`. |

- Every command that talks to Cloud reuses the Computer's saved Sign-in, `--name` picking it, or signs in with a device code. `--yes` skips each question.
- `remove --delete-data` is the only command that deletes Plugin data. While the Computer runs it keeps the data and says to stop it first.
- `ke-connect` exits 75 when Cloud refuses its Heartbeat Generation. A Release built against another Host API Generation is not run: its Plugin is Failed, saying to update the CLI or rebuild the Plugin with the current kit. A `plugin.json` that names no `contracts` is refused the same way.
- From this repository, `bin/ke-connect.mjs` runs the source with `tsx`, never the Launcher, so `node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/todos` needs no build.

### Test it

`pnpm test` runs the Actors against a fake world of every Service (`src/actor-cli/tests/`), both Runners and the Host API for real (`src/services/runner/tests/`, Docker skipped when `docker info` fails), the signed local server against a real process (`src/services/server/tests/`), the Releases from a fake GitHub, a fake Cloud and a local folder (`src/services/releases/tests/`), `release` and `releases` on a fake build, and the real Runtime build (`src/commands/tests/`), the Launcher against a fake Cloud and tiny fake Runtimes (`src/tests/launcher.test.ts`), a build of a Plugin and the tools `check` runs (`src/services/build/tests/`), and the Cli on its Fakes through DevTools (`src/tests/devtools.test.ts`). The CLI against a real Cloud, end to end, is in [`connect-dev`](../dev/README.md), which starts each Computer with `@kestack/connect/testing`:

```ts
import { startComputer } from '@kestack/connect/testing';

const computer = await startComputer({
  name: 'mac',
  cloud: cloud.url,
  where,
  packages: join(home, 'packages'),
  port,
  tunnel: (opened) => `https://${host}`,
  fetch,
});
// … call it through Cloud, then
await computer.stop();
```
