# connect-dev

Runs every part of Connect at once for development, adds Versions of its Plugins, and tests the CLI against a real Cloud.

## Big picture

Connect is the CLI in [`cli/`](../cli/README.md), the Cloud in
[`cloud/`](../cloud/README.md) and the Plugins in [`plugins/`](../plugins/).
This package is where you go to work on them together. It holds no code of
any of them: it runs them side by side, adds each Plugin's Versions, and holds the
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
- It starts Cloud's `dev:real` under Portless, waits until it
  answers, then starts `ke-connect serve dev` against it, with a real
  Cloudflare tunnel.
- Given a name, it runs the Computer `dev-<name>` instead. When Cloud
  already answers, it runs only the Computer against it, so a second
  run sits beside the first. Each Computer signs in on its own.
- The CLI runs each Official Plugin from its source in `apps/connect/plugins/`, not from its
  Version, so a change shows when it is restarted in the Hub.
- The Computer `dev` keeps its data in `apps/connect/dev/.dev/`, git-ignored, never in
  the folders a Computer of the User's own uses.
- Ctrl-C stops both; either one stopping stops the other.

### Run Connect against a pull request's preview

```sh
pnpm dev:pr         # from anywhere in the repository
pnpm dev:pr --wait  # waits for the preview to reach this commit
pnpm dev:pr second  # another Computer, pr<N>-second, beside the first
```

- Every pull request that touches Connect gets its own Connect at
  `pr<N>-connect.kishore.app`, with its own database and its own
  Versions, signed in through the production Auth Worker, and removed when
  the pull request closes (`deploy-connect.yml`, `cleanup-connect.yml`).
- `dev:pr` finds this branch's pull request and stops, saying why, unless
  the branch, the pull request and its preview are all on one commit; the
  preview tells its commit at `/rpc/version`.
- It then runs this branch's CLI as the Computer `pr<N>` against
  that preview, keeping its data in `apps/connect/dev/.dev/pr<N>/`. Its Plugins download
  from the preview, as a User's Computer gets them, never from source.
- Open the preview's URL on any device, a phone too, to reach it. The
  folder of a closed pull request's preview is removed on the next run.

### Add a Version of a Plugin

```sh
pnpm -F connect-dev version:plugin todos "What changed, in one line"
pnpm -F connect-dev version:plugin todos "Asks for the Directory" --min-cli 0.13.0
```

- It builds the Plugin's Version, `dist/package/`, with
  `connect-plugin build`, and appends it to the Plugin's Version Log,
  `versions.json`: the sha256 of its `plugin.json`, the line, its Minimum
  CLI, and what the Version says the Plugin is about and whether it has an
  MCP. Commit both with the change. A Plugin still on the old
  `releases.json` is moved to `versions.json`, every hash kept.
- A Minimum CLI newer than the CLI's own version is refused.
- The Minimum CLI, the oldest CLI that can run the Version, stays the one
  before unless `--min-cli` raises it. Raise it when the Plugin needs
  something only a newer CLI gives; an older one then shows the Plugin as
  Failed, naming the CLI it needs.
- The Version Log's shape is the `VersionLog` Schema: the Plugin's `name`
  and `enabledByDefault`, then its `versions`, the latest last
  ([ADR 0024](../docs/adr/0024-the-release-log-describes-the-plugin-and-each-release.md)).
- `pnpm lint` runs `check:plugins`, which builds every Official Plugin and
  fails when its build is not the latest in its Version Log, or the Log
  does not match the Plugin, so a deploy publishes to Cloud exactly the
  Versions Computers are told to run
  ([ADR 0014](../docs/adr/0014-a-plugin-server-ships-as-one-file-checked-by-ci.md),
  [ADR 0033](../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)).
  It fails too when a Plugin with a Plugin UI is missing from fake mode's
  list in `cloud/src/fake.ts`.

### Test the CLI against Cloud

`pnpm test` starts a real CLI with a fake tunnel and a local Auth Worker
against Cloud's real server over SQLite, and calls a Plugin through it.
