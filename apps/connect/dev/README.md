# connect-dev

Runs every part of Connect at once for development, releases its Plugins, and tests ke-connect against a real Connect Cloud.

## Big picture

Connect is the CLI in [`cli/`](../cli/README.md), the Cloud in
[`cloud/`](../cloud/README.md) and the Plugins in [`plugins/`](../plugins/).
This package is where you go to work on them together. It holds no code of
any of them: it runs them side by side, releases each Plugin, and holds the
one test that runs the CLI and the Cloud for real. Connect's words are in
[CONTEXT.md](../CONTEXT.md) and its decisions in [docs/adr/](../docs/adr/).

`dev:real` needs the local Auth Worker at `auth.kishore.computer`, which
`apps/auth` runs once for every worktree. It never starts its own. `bot`
runs the Claude Code installed and signed in on the Computer.

## Usage

### Run Connect for real on this machine

```sh
pnpm -F auth-worker dev  # once, for every worktree
pnpm -F connect-dev dev:real
pnpm -F connect-dev dev:real second  # another Computer, dev-second, beside the first
```

- It stops at once, saying so, when the Auth Worker does not answer.
- It starts Connect Cloud's `dev:real` under Portless, waits until it
  answers, then starts `ke-connect serve dev` against it, with a real
  Cloudflare tunnel.
- Given a name, it runs the Computer `dev-<name>` instead. When Connect
  Cloud already answers, it runs only the Computer against it, so a second
  run sits beside the first. Each Computer signs in on its own.
- It first builds `notes`, `habits` and `board` and adds them to the
  Computer as Local Plugins.
- `ke-connect` runs each official Plugin from its source in `apps/connect/plugins/`, not from its
  Release, so a change shows on its Status Page's Restart.
- The Computer `dev` keeps its data in `apps/connect/dev/.dev/`, git-ignored, never in
  the folders a Computer of the User's own uses.
- Ctrl-C stops both; either one stopping stops the other.

### Add a Local Plugin to a Computer

```sh
pnpm -F connect-dev plugin:add notes             # dev:real's Computer dev
pnpm -F connect-dev plugin:add all dev-second
```

- It builds `apps/connect/plugins/<name>` with `connect-plugin build`, then
  runs `ke-connect plugin add` on its `dist/package/`, which copies the
  Package into the Computer's `registry/<name>/`, where `ke-connect` runs it
  as `<name>/default` within three seconds.
- The Computer is one of `dev:real`'s, in `apps/connect/dev/.dev/`. For one
  of yours, run `ke-connect plugin add apps/connect/plugins/<name> <computer>`
  after the build.
- `all` is every Plugin with no `releases.json`: `notes`, `habits` and
  `board`. `dev:real` adds them all before it starts the Computer.
- Fake mode needs none of this: `pnpm -F @kestack/connect-cloud dev` builds
  `notes`, `board` and `habits` and runs each on every fake Computer.

### Run Connect against a pull request's preview

```sh
pnpm dev:pr         # from anywhere in the repository
pnpm dev:pr --wait  # waits for the preview to reach this commit
pnpm dev:pr second  # another Computer, pr<N>-second, beside the first
```

- Every pull request that touches Connect gets its own Connect at
  `pr<N>-connect.kishore.app`, with its own database and its own Cloud
  registry, signed in through the production Auth Worker, and removed when
  the pull request closes (`deploy-connect.yml`, `cleanup-connect.yml`).
- `dev:pr` finds this branch's pull request and stops, saying why, unless
  the branch, the pull request and its preview are all on one commit; the
  preview tells its commit at `/rpc/version`.
- It then runs this branch's `ke-connect` as the Computer `pr<N>` against
  that preview, keeping its data in `apps/connect/dev/.dev/pr<N>/`. Its Plugins download
  from the preview, as a User's Computer gets them, never from source.
- Open the preview's URL on any device, a phone too, to reach it. The
  folder of a closed pull request's preview is removed on the next run.

### Release a Plugin

```sh
pnpm -F connect-dev release:plugin todos "What changed, in one line"
pnpm -F connect-dev release:plugin todos "Asks for the Directory" --min-connect 0.13.0
```

- It builds the Plugin into its Package, `dist/package/`, with
  `connect-plugin build`, and appends a Release to the Plugin's Release
  Log, `releases.json`: the sha256 of its `plugin.json`, the line, its
  `minConnect`, and what the Package says the Plugin is about and whether
  it has an MCP. Commit both with the change.
- A `minConnect` newer than `ke-connect`'s own version is refused.
- `minConnect`, the oldest `ke-connect` that can run the Release, stays the
  one before unless `--min-connect` raises it. Raise it when the Plugin
  needs something only a newer `ke-connect` gives; an older one then shows
  each of its Instances as Failed, naming the version it needs.
- The Release Log's shape is the `ReleaseLog` Schema: the Plugin's `name`
  and `enabledByDefault`, then its `releases`, the latest last
  ([ADR 0024](../docs/adr/0024-the-release-log-describes-the-plugin-and-each-release.md)).
- `pnpm lint` runs `check:plugins`, which builds every official Plugin and
  fails when its Package is not the latest in its Release Log, or the Log
  does not match the Plugin, so a deploy publishes to the Cloud registry
  exactly the Releases Computers are told to run
  ([ADR 0014](../docs/adr/0014-a-plugin-server-ships-as-one-file-checked-by-ci.md),
  [ADR 0033](../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)).
  It fails too when a Plugin with a page is missing from fake mode's list
  in `cloud/src/fake.ts`.

### Test ke-connect against Connect Cloud

`pnpm test` starts a real `ke-connect` with a fake tunnel and a local Auth
Worker against Connect Cloud's real server over SQLite, and calls a Plugin
through it.
