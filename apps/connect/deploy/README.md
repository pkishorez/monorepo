# @kestack/connect-deploy

Deploys Connect as one Cloudflare Worker: the Cloud's Worker with the Hub's build in front, its D1 database, its routes and the Release list, with Alchemy

## Big picture

Connect runs as one Worker. This package composes it:
`src/worker.ts` hands each request to `serve` from
[`@kestack/connect-cloud`](../cloud/README.md) and, for anything Cloud does
not answer, to the Hub, [`@kestack/connect-hub`](../hub/README.md): its
built files from `env.ASSETS`, and its App Shell for any other page.
`vite.config.ts` builds the Hub from `../hub` and adds two
virtual modules the Worker reads: the Hub's file list
(`infra/hub-files.ts`) and the Release list (`infra/releases.ts`).
`alchemy.run.ts` and `infra/` describe what is deployed. Words are in
[../cloud/CONTEXT.md](../cloud/CONTEXT.md), decisions in
[../docs/adr/](../docs/adr/).

## Usage

### Run it on this machine

`pnpm dev:real` runs the Worker on this machine under `alchemy dev`, at the
URL `portless get connect.kishore` prints for this branch, with a local D1
and the dev Auth at `auth.kishore.computer`, which must be running.
`pnpm -F connect-dev dev:real` starts it with a real CLI beside it. Alchemy
keeps its local state in `.alchemy/`, git-ignored.

### Deploy it

`pnpm deploy` runs `alchemy.run.ts`: the Worker at `connect.kishore.app`, or
`connect.kestack.dev` for staging, and its D1 database
`connect-cloud-<stage>`. CI runs it: see
[docs/ci.md](../../../docs/ci.md#staging-and-the-ship-button). The Worker serves that one
origin only: a Plugin's calls, Bundle and file links live under
`/p/<plugin>/` on it, so there are no Plugin subdomains, routes or wildcard
DNS records
([ADR 0067](../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).

- Cloud has no Plugin registry: the deploy reads nothing from `../plugins/`
  but the Release list, and every Plugin is one a User added
  ([ADR 0046](../docs/adr/0046-no-plugin-registry-yet-a-user-adds-every-plugin.md)).
- The Release list comes from the file `CONNECT_RELEASES` names, relative to
  this folder; a preview writes its archives to `../hub/public/releases`,
  which the Worker serves under `/releases/`.
- The Minimum CLI comes from `minCli` in the connect package's
  `package.json`, when it names one. One newer than that package's version
  fails a `prod` deploy; any other stage warns and answers every CLI until
  it is released.
- The Worker imports `@kestack/connect-cloud/server` from its build, so run
  `pnpm --filter '@kestack/connect-deploy^...' run build` first, as CI does.

### Test it

`pnpm test` checks the Release list a dev build makes from the folders of
`../plugins/`.
