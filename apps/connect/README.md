# connect

Runs every part of Connect at once for development, releases its Plugins, and tests ke-connect against a real Connect Cloud.

## Big picture

Connect ships as two parts, each its own package:
[`ke-connect/`](ke-connect/README.md) (`@kestack/connect`, the program on
each Computer) and [`cloud/`](cloud/README.md) (`@kestack/connect-cloud`,
the App and the Cloud API on one Worker), and each Plugin is a package of
its own under [`plugins/`](plugins/): [`todos`](plugins/todos/README.md),
the one to copy, and [`bot`](plugins/bot/README.md), which chats with
Claude Code over the other Plugins' MCPs. A Plugin learns about the User's
other Computers only by asking `ke-connect` through the Host API
([ADR 0019](docs/adr/0019-a-plugin-asks-ke-connect-through-the-host-api.md)).
Their words are in
[CONTEXT.md](CONTEXT.md) and the decisions in [docs/adr/](docs/adr/). This
package holds no code of either: it runs them together, releases each
Plugin, and holds the one test that runs both for real.

`pnpm dev:real` needs the local Auth Worker at `auth.kishore.computer`,
which `apps/auth` runs once for every worktree. It never starts its own.
`bot` runs the Claude Code installed and signed in on the Computer.

## Usage

### Run Connect for real on this machine

```sh
pnpm -F auth-worker dev  # once, for every worktree
pnpm -F connect dev:real
```

- It stops at once, saying so, when the Auth Worker does not answer.
- It starts Connect Cloud's `dev:real` under Portless, waits until it
  answers, then starts `ke-connect serve dev` against it, with a real
  Cloudflare tunnel.
- `ke-connect` runs each Plugin from its source in `plugins/`, not from its
  Release, so a change shows on its Status Page's Restart.
- The Computer `dev` keeps its data in `.dev/` here, git-ignored, never in
  the folders a Computer of the User's own uses.
- Ctrl-C stops both; either one stopping stops the other.

### Release a Plugin

```sh
pnpm -F connect release:plugin todos "What changed, in one line"
```

- It builds the Plugin's one file and adds its sha256 to the Plugin's
  `releases.json`, the Release Log. Commit both with the change.
- `pnpm lint` runs `check:plugins`, which builds every Plugin and fails when
  a build is not the latest in its Release Log, so a deploy never carries a
  Plugin UI newer than the Release Computers run
  ([ADR 0014](docs/adr/0014-a-plugin-server-ships-as-one-file-checked-by-ci.md)).

### Test ke-connect against Connect Cloud

`pnpm test` starts a real `ke-connect` with a fake tunnel and a local Auth
Worker against Connect Cloud's real server over SQLite, and calls a Plugin
through it.
