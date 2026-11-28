# connect

Runs every part of Connect at once for development: `pnpm dev:real` starts Connect Cloud and a ke-connect beside it, against the one local Auth Worker.

## Big picture

Connect ships as two parts, each its own package:
[`ke-connect/`](ke-connect/README.md) (`@kestack/connect`, the program on
each Computer) and [`cloud/`](cloud/README.md) (`@kestack/connect-cloud`,
the App and the Cloud API on one Worker). Their words are in
[CONTEXT.md](CONTEXT.md) and the decisions in [docs/adr/](docs/adr/). This
package holds no code of either; it only runs them together.

`pnpm dev:real` needs the local Auth Worker at `auth.kishore.computer`,
which `apps/auth` runs once for every worktree. It never starts its own.

## Usage

### Run Connect for real on this machine

```sh
pnpm -F auth-worker dev  # once, for every worktree
pnpm -F connect dev:real
```

- It stops at once, saying so, when the Auth Worker does not answer.
- It starts Connect Cloud's `dev` under Portless, waits until it answers,
  then starts `ke-connect serve dev` against it, with a real Cloudflare
  tunnel.
- The Computer `dev` keeps its data in `.dev/` here, git-ignored, never in
  the folders a Computer of the User's own uses.
- Ctrl-C stops both; either one stopping stops the other.
