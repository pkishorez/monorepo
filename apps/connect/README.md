# connect

Runs every part of Connect at once for development, releases its Plugins, and tests ke-connect against a real Connect Cloud.

## Big picture

Connect ships as two parts, each its own package:
[`ke-connect/`](ke-connect/README.md) (`@kestack/connect`, the program on
each Computer) and [`cloud/`](cloud/README.md) (`@kestack/connect-cloud`,
the App and the Cloud API on one Worker), and each Plugin is a package of
its own under [`plugins/`](plugins/): [`todos`](plugins/todos/README.md),
the one to copy, and [`bot`](plugins/bot/README.md), which chats with
Claude Code over the other Plugins' MCPs. A Plugin runs on a Computer as
named Instances, each started as a process or in Docker, and knows only the
address it serves on, its data folder, and the Host API it tells its Status
to ([ADR 0020](docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md),
[0021](docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md),
[0022](docs/adr/0022-a-plugin-runs-as-named-instances.md)).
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

### Run Connect against a pull request's preview

```sh
pnpm dev:pr         # from anywhere in the repository
pnpm dev:pr --wait  # waits for the preview to reach this commit
pnpm dev:pr second  # another Computer, pr<N>-second, beside the first
```

- Every pull request that touches Connect gets its own Connect at
  `pr<N>-connect.kishore.app`, with its own database and its Plugins'
  Releases, signed in through the production Auth Worker, and removed when
  the pull request closes (`deploy-connect.yml`, `cleanup-connect.yml`).
- `dev:pr` finds this branch's pull request and stops, saying why, unless
  the branch, the pull request and its preview are all on one commit; the
  preview tells its commit at `/rpc/version`.
- It then runs this branch's `ke-connect` as the Computer `pr<N>` against
  that preview, keeping its data in `.dev/pr<N>/`. Its Plugins download
  from the preview, as a User's Computer gets them, never from source.
- Open the preview's URL on any device, a phone too, to reach it. The
  folder of a closed pull request's preview is removed on the next run.

### Release a Plugin

```sh
pnpm -F connect release:plugin todos "What changed, in one line"
pnpm -F connect release:plugin todos "Asks for the Directory" --min-connect 0.13.0
```

- It builds the Plugin's one file and appends a Release to the Plugin's
  Release Log, `releases.json`: its sha256, the line, its `minConnect`, and
  what the build says the Plugin is about and whether it has an MCP. Commit
  both with the change.
- `minConnect`, the oldest `ke-connect` that can run the Release, stays the
  one before unless `--min-connect` raises it. Raise it when the Plugin
  needs something only a newer `ke-connect` gives; an older one then shows
  each of its Instances as Failed, naming the version it needs.
- The Release Log's shape is the `ReleaseLog` Schema: the Plugin's `name`
  and `enabledByDefault`, then its `releases`, the latest last
  ([ADR 0024](docs/adr/0024-the-release-log-describes-the-plugin-and-each-release.md)).
- `pnpm lint` runs `check:plugins`, which builds every Plugin and fails when
  a build is not the latest in its Release Log, or the Log does not match
  the Plugin, so a deploy never carries a Plugin UI newer than the Release
  Computers run
  ([ADR 0014](docs/adr/0014-a-plugin-server-ships-as-one-file-checked-by-ci.md)).

### Test ke-connect against Connect Cloud

`pnpm test` starts a real `ke-connect` with a fake tunnel and a local Auth
Worker against Connect Cloud's real server over SQLite, and calls a Plugin
through it.
