# connect-dev

Runs every part of Connect at once for development, and tests the CLI, Cloud and a Plugin end to end.

## Big picture

Connect is the CLI in [`cli/`](../cli/README.md), the Cloud in
[`cloud/`](../cloud/README.md), the Hub in [`hub/`](../hub/README.md),
deployed together by [`deploy/`](../deploy/README.md), and the Plugins in
[`plugins/`](../plugins/).
This package is where you go to work on them together. It holds no code of
any of them: it runs them side by side, and holds the end-to-end tests
that run the CLI, Cloud and the todos Plugin together. Connect's words are in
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
- It starts Cloud's `dev:real` (in `deploy/`) under Portless, waits until it
  answers, then starts `ke-connect serve dev` against it, with a real
  Cloudflare tunnel.
- Given a name, it runs the Computer `dev-<name>` instead. When Cloud
  already answers, it runs only the Computer against it, so a second
  run sits beside the first. Each Computer signs in on its own.
- A new Computer starts with every app off. Add one from the Hub: open the
  Computer, then Add. This Cloud lists every folder in
  `apps/connect/plugins/` as an official app, but a `local-` one, and the CLI builds it from
  source; a change shows as a new `local-` Version.
- For an app of your own, in a folder named `local-<name>`, run
  `ke-connect add ./local-<name> --name dev`: it runs on this Computer only.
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
  the pull request closes (`release.yml` calls `deploy-connect.yml`, then `cleanup-connect.yml` handles closure).
- `dev:pr` finds this branch's pull request and stops, saying why, unless
  the branch, the pull request and its preview are all on one commit; the
  preview tells its commit at `/rpc/version`.
- It then runs this branch's CLI as the Computer `pr<N>` against
  that preview, keeping its data in `apps/connect/dev/.dev/pr<N>/`.
- Add an app from the preview's Hub: open the Computer, then Add. The
  preview lists the archives it serves itself at `/releases/`, built from
  the pull request's commit, and the CLI downloads one and checks its hash,
  as a User's Computer does, never building from source.
- For an app of your own, in a folder named `local-<name>`, run
  `ke-connect add ./local-<name> --name pr<N>`: it runs on this Computer
  only, built from that folder.
- Open the preview's URL on any device, a phone too, to reach it. The
  folder of a closed pull request's preview is removed on the next run.

### Test Connect end to end

```sh
pnpm -F connect-dev test
```

Each test runs Cloud's Worker in this process over SQLite, a fake Auth
Worker, and a real CLI with its real Runner, local server, Releases and
Sign-in; only the tunnel is faked, pointing at the CLI's local port. The
test Cloud takes a release list, as a deployed one does: todos built from
its folder by `ke-connect build`, or an archive made by `ke-connect
releases` that the Cloud serves at `/releases/`. Nothing reaches the
network, cloudflared or GitHub.

- `tests/flow/`: Install from the Hub puts todos on a Computer, which runs
  it, and the Browser's line works through the Worker: `/computers`, the
  kit's own client calling `/c/<computer>/rpc`, and the one MCP at
  `connect.<zone>/mcp` with its `computer` argument and `computers` tool.
- `tests/access/`: every refusal, through HTTP: signed out, another
  Plugin's Origin, MCP without a Credential, a call to the
  Computer that Cloud did not sign, a Plugin's Credential at another
  Plugin, and a Plugin's page at the Hub API.
- `tests/data/`: a new Version whose tables would break the data is held
  with its reason while the old one runs; `ke-connect update --force` sets
  the old database aside, renamed and still on disk, and starts afresh; a
  safe Version is taken.
- `tests/release/`: `ke-connect releases` turns todos into an archive; the
  Computer downloads it from Cloud, checks its hash and runs it at that
  Version; after a deploy with a newer release it moves to it at the next
  Heartbeat with its data kept; an archive that is not the one listed is
  refused, and nothing of it runs.
- `tests/local/`: `ke-connect add` of a folder named `local-<name>` runs it
  on that Computer and leaves it off on another; a folder not named so is
  refused, and so is the same name from a second Computer.
- The files run one after another, so two never build a Plugin at once.
