# Connect

Connect puts your computers in your pocket.

## Big picture

You see three words. **Computers** are the machines you set up, listed by
name with whether each is online. **Apps** run on those Computers and keep
their data there, such as your to-dos, bookmarks and videos; each opens on
your phone and reaches any of your Computers. **Bot** is coming: one app
that may use every other app for you.

1. **Install.** On each computer, run `npx @kestack/connect`. It signs you
   in, opens a tunnel and joins your Computers.
2. **Open the Hub** at `connect.<zone>`, on any phone or browser. It shows
   your Computers, a tab per app, and Settings.
3. **Add your apps.** A new account has none. Add one from Settings, or
   with `ke-connect add github.com/<owner>/<repo>#<plugin>`; Todos, for
   one, is `github.com/pkishorez/monorepo#todos`.
4. **Hand them to a bot.** Add `github.com/pkishorez/monorepo#bot`, and make
   bots that use your apps, on any of your Computers, when you ask or on a
   schedule.
5. **Build your own.** An app is a Plugin: actions, tables and a UI, written
   with the kit. `ke-connect check` runs its types, tests, a build and a
   check that its tables still read the data already kept; `ke-connect
   build` makes its Package. `ke-connect add ./my-plugin` runs a local
   folder on your Computers while you work on it.

Everything goes through one Cloudflare Worker: the Browser never learns
where a Computer is, and a Computer answers only calls the Worker signed.

## Parts

| Folder                            | Package                     | What it is                                                                                                                           |
| --------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [`protocol/`](protocol/README.md) | `@kestack/connect-protocol` | What the CLI and Cloud say to each other: the Heartbeat, the forward, a Package.                                                     |
| [`plugin/`](plugin/README.md)     | `@kestack/connect-plugin`   | The kit a Plugin is written with: define it, serve it, draw its UI.                                                                  |
| [`cli/`](cli/README.md)           | `@kestack/connect`          | `ke-connect`: makes a machine a Computer, runs its Plugins, builds and checks one.                                                   |
| [`cloud/`](cloud/README.md)       | `@kestack/connect-cloud`    | The one Worker: the Hub, the Heartbeat, every Plugin's door and Bot's MCP.                                                           |
| [`plugins/`](plugins/)            | `@kestack/connect-plugin-*` | Connect's own Plugins: [todos](plugins/todos/README.md), [bookmarks](plugins/bookmarks/README.md), [video](plugins/video/README.md). |
| [`dev/`](dev/README.md)           | `connect-dev`               | Runs every part at once, and tests them end to end.                                                                                  |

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
  [0051](docs/adr/0051-only-bot-calls-apps-and-asks-first.md) (Bot),
  [0052](docs/adr/0052-an-app-reaches-the-phone-through-the-hub.md) (the phone),
  [0054](docs/adr/0054-an-app-page-says-when-it-has-drawn.md) (its frame) and
  [0046](docs/adr/0046-no-plugin-registry-yet-a-user-adds-every-plugin.md)
  (a User adds every app).
- Connect's own Plugins are released as GitHub Releases, `<plugin>@<version>`
  with `<plugin>-<version>.tgz`, by the release workflow after their version
  changes on `main`.
