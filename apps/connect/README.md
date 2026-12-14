# Connect

Connect puts your computers in your pocket.

## Big picture

You see three words. **Computers** are the machines you set up, listed by
name with whether each is online. **Apps** run on those Computers and keep
their data there, such as your to-dos, videos and bookmarks; each opens on
your phone and reaches any of your Computers. **Bot** is coming: one app
that may use every other app for you.

1. **Install.** On each computer, run `npx @kestack/connect@latest`. It
   needs Node. It signs you in, opens a tunnel and joins your Computers.
2. **Open the Hub** at `connect.<zone>`, on any phone or browser. It shows
   your Computers, a tab per app, and Settings.
3. **Add your apps.** A new Computer has none. Open it in the Hub and add
   Todos, Library or Bot: it downloads the app, starts it, and keeps it up
   to date.
4. **Hand them to a bot.** Add Bot, and make bots that use your apps, on any
   of your Computers, when you ask or on a schedule.
5. **Build your own.** An app is a Plugin: actions, tables and a UI, written
   with the kit. `ke-connect check` runs its types, tests, a build and a
   check that its tables still read the data already kept; `ke-connect
   build` makes its Package. `ke-connect add ./local-notes` runs a local
   folder on that Computer while you work on it.

Everything goes through one Cloudflare Worker: the Browser never learns
where a Computer is, and a Computer answers only calls the Worker signed.

## Parts

| Folder                            | Package                     | What it is                                                                                     |
| --------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------- |
| [`protocol/`](protocol/README.md) | `@kestack/connect-protocol` | What the CLI and Cloud say to each other: the Heartbeat, the forward, a Package.               |
| [`plugin/`](plugin/README.md)     | `@kestack/connect-plugin`   | The kit a Plugin is written with: define it, serve it, draw its UI.                            |
| [`cli/`](cli/README.md)           | `@kestack/connect`          | `ke-connect`: makes a machine a Computer, runs its Plugins, builds and checks one.             |
| [`cloud/`](cloud/README.md)       | `@kestack/connect-cloud`    | The one Worker: the Hub's API, the Heartbeat, every Plugin's door and Bot's MCP.               |
| [`hub/`](hub/README.md)           | `@kestack/connect-hub`      | The Hub: the web app a User opens, Computers, a tab per Plugin, and Settings.                  |
| [`deploy/`](deploy/README.md)     | `@kestack/connect-deploy`   | Puts Cloud and the Hub in one Worker and deploys it.                                           |
| [`plugins/`](plugins/)            | `@kestack/connect-plugin-*` | Connect's own Plugins: [todos](plugins/todos/README.md), [library](plugins/library/README.md). |
| [`dev/`](dev/README.md)           | `connect-dev`               | Runs every part at once, and tests them end to end.                                            |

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
  (a Chat in every app) and
  [0065](docs/adr/0065-actions-are-queries-and-mutations-with-a-risk.md)
  (queries, mutations and risk).
- Connect's own Plugins ship with the Connect deploy: each is built, named
  by its hash, and listed in the release list that Cloud serves. A preview
  keeps the archives itself; production publishes each as a GitHub Release,
  `<plugin>@<version>`. A Plugin changes in production only once its
  `releases.json` says why.
