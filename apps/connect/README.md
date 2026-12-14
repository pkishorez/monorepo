# Connect

Connect puts your computers in your pocket.

## Big picture

You see two words. **Computers** are the machines you set up, listed by
name with whether each is online. **Apps** run on those Computers and keep
their data there, such as your to-dos, videos and bookmarks; each opens in
the Hub, on your phone too, and reaches any of your Computers. Every app
has a **Chat**: an agent on your Computer that uses that app for you.

1. **Install.** On each computer, run `npx @kestack/connect@latest`. It
   needs Node. It signs you in, opens a tunnel and joins your Computers.
2. **Open the Hub** at `connect.<zone>`, on any phone or browser. It shows
   your Computers, a tab per app, and Settings.
3. **Add your apps.** A new Computer has none. Open it in the Hub and add
   Todos or Library: it downloads the app, starts it, and keeps it up to
   date.
4. **Ask in any app.** Its Chat runs an agent on one of your Computers over
   that app's own actions, and asks you first before anything risky.
5. **Build your own.** An app is a Plugin: actions, tables and a UI, written
   with the kit. `ke-connect check` runs its types, tests, a build and a
   check that its tables still read the data already kept; `ke-connect
   build` makes its Package. `ke-connect add ./local-notes` runs a local
   folder on that Computer while you work on it.

Everything goes through one Cloudflare Worker: the Browser never learns
where a Computer is, and a Computer answers only calls the Worker signed.

## Parts

Each box and each contract between two boxes is its own package
([ADR 0067](docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).
Only `@kestack/connect` and `@kestack/connect-plugin` are published.

| Folder                                            | Package                            | What it is                                                                                                                                           |
| ------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`contracts/plugin/`](contracts/plugin/README.md) | `@kestack/connect-plugin-contract` | What a Plugin is: `Plugin.define`, its actions, `plugin.json` and `tables.json`.                                                                     |
| [`contracts/cloud/`](contracts/cloud/README.md)   | `@kestack/connect-cloud-contract`  | What the CLI, Cloud and the Hub say: the Heartbeat, the Forward and `mayCall`, the Live line, the Hub API, the Release list.                         |
| [`contracts/host/`](contracts/host/README.md)     | `@kestack/connect-host-contract`   | What the Hub and a Plugin page say in a Frame: Host RPC and its handshake.                                                                           |
| [`cli/`](cli/README.md)                           | `@kestack/connect`                 | `ke-connect`: makes a machine a Computer, runs its Plugins, builds and checks one.                                                                   |
| [`cloud/`](cloud/README.md)                       | `@kestack/connect-cloud`           | The Worker: the Hub's API, the Heartbeat, every Plugin's route under `/p/<plugin>/` and the one MCP.                                                 |
| [`hub/`](hub/README.md)                           | `@kestack/connect-hub`             | The Hub: the web app a User opens, Computers, a tab per Plugin with its page in a Frame, and Settings.                                               |
| [`deploy/`](deploy/README.md)                     | `@kestack/connect-deploy`          | Puts Cloud and the Hub in one Worker and deploys it.                                                                                                 |
| [`shell/`](shell/README.md)                       | `@kestack/connect-shell`           | The iOS and Android app: installs the Hub and each Plugin page and serves them.                                                                      |
| [`kit/plugin/`](kit/plugin/README.md)             | `@kestack/connect-plugin`          | The kit a Plugin is written with, over `kit/server` (its server) and `kit/ui` (its page).                                                            |
| [`plugins/`](plugins/)                            | `@kestack/connect-plugin-*`        | Connect's own Plugins: [todos](plugins/todos/README.md), [library](plugins/library/README.md), [AI Explainer](plugins/local-ai-explainer/README.md). |
| [`dev/`](dev/README.md)                           | `connect-dev`                      | Runs every part at once, and tests them together.                                                                                                    |

## How the pieces talk

- **CLI → Cloud**, the Heartbeat: each Computer reports its Tunnel and its
  Plugins; the answer says what to run. **Cloud → CLI**, the Forward:
  every call to a Computer, signed with its Computer Key, through its
  Tunnel. Both speak the Cloud contract.
- **Hub → Cloud**, the You line: the Hub's API, the Live line, and every
  Plugin's calls, files and Bundle under `/p/<plugin>/`, signed in as the
  User. Also the Cloud contract.
- **Plugin page → Hub**: a Plugin page runs only in a Frame the Hub draws,
  a sandboxed `blob:` page built from its Bundle on the web, an installed
  Local page in the Shell. It fetches nothing itself: it hands the Hub a
  `MessagePort` and speaks only Host RPC over it, and the Hub relays to
  Cloud for that Plugin and Account. This is the Host contract.
- **A Chat's agent → Cloud**: `/mcp`, with a Chat credential, only to the
  Plugin it is about.

## Run, develop and test

```sh
pnpm -F @kestack/connect-hub dev      # the Hub alone, on its Fakes
pnpm -F @kestack/connect dev          # the CLI alone, on its Fakes, in DevTools
pnpm -F connect-dev dev:real          # Cloud and a real Computer on this machine
pnpm dev:pr                           # this branch's CLI against its PR preview
pnpm -F connect-dev test              # every seam and the end-to-end suite
node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/todos
```

Tests live in four rings, each catching a break where it happens: each
contract alone, each box on its Fakes, each pair of boxes across one
contract (`dev/tests/seams/`), and a few journeys through every box
(`dev/tests/e2e/`). Where each test belongs is in [AGENTS.md](AGENTS.md).

## More

- [CONTEXT.md](CONTEXT.md): the words Connect uses.
- [AGENTS.md](AGENTS.md): the rules for changing it, data safety first.
- [docs/adr/](docs/adr/): its decisions; start with
  [0041](docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)
  (three boxes, three lines),
  [0042](docs/adr/0042-a-plugin-is-tables-actions-and-a-ui.md) (a Plugin),
  [0043](docs/adr/0043-access-you-a-plugin-bot.md) (who may call what),
  [0044](docs/adr/0044-plugins-are-published-as-github-releases.md)
  (Releases),
  [0045](docs/adr/0045-mcp-goes-through-the-worker-with-a-token.md) (MCP),
  [0052](docs/adr/0052-an-app-reaches-the-phone-through-the-hub.md) (the phone),
  [0054](docs/adr/0054-an-app-page-says-when-it-has-drawn.md) (its frame),
  [0062](docs/adr/0062-official-apps-ship-with-the-deploy-in-a-release-list.md)
  (official apps and the release list),
  [0063](docs/adr/0063-every-app-is-agent-first-a-chat-over-its-own-actions.md)
  (a Chat in every app),
  [0065](docs/adr/0065-actions-are-queries-and-mutations-with-a-risk.md)
  (queries, mutations and risk) and
  [0067](docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)
  (Plugins only in Hub frames, and the packages).
- Connect's own Plugins ship with the Connect deploy: each is built, named
  by its hash, and listed in the release list that Cloud serves. A preview
  keeps the archives itself; production publishes each as a GitHub Release,
  `<plugin>@<version>`. A Plugin changes in production only once its
  `releases.json` says why.
