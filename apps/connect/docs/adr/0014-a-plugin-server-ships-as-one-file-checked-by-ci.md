# A Plugin Server ships as one file per Release, released by hand and checked by CI

> **Status:** partly replaced by [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md). A Release is a
> Package, `plugin.json` and the files it names, `server.mjs` among them,
> named by the sha256 of its `plugin.json` and kept in Connect Cloud's
> registry, `connect-packages-<stage>`. Releasing by hand, and CI refusing a
> build that is not the latest Release, stand.

A Release is one self-contained `.mjs`, named by its sha256, kept in R2. A
Computer downloads it as soon as the Plugin is enabled, checks the sha, and
runs it in its own process. A new Release stops the old process and starts
the new one, which is how a Plugin is swapped without a new `ke-connect`.
Releases are made only by `pnpm release:plugin <name> "<summary>"`, which
adds the sha to the Plugin's Release Log. CI, and the deploy, refuse a
Plugin Server whose build is not the latest in its Release Log. Each Plugin
UI ships inside the App, so this is what keeps the deployed UI and the
Release Computers run from drifting apart. Which `ke-connect` may run a
Release is decided by Minimum Connect alone. In `dev:real`, `ke-connect`
runs each Plugin Server from workspace source and makes no Release.

## Considered Options

- **An npm package per Plugin**: rejected. It puts npm in the path of every
  enable and update, and names a Release by version, not by content.
- **Every Plugin Server built into `ke-connect`**: rejected. A Plugin could
  change only with a new `ke-connect`.
- **Every deploy publishes whatever it builds**: rejected. A change to the
  build tooling alone would give a new sha, and every Computer would
  restart every Plugin on every deploy.
- **Start a Plugin Server on its first call**: rejected for now. Plugins run
  background work, and an agent calling one expects it ready.

## Consequences

- The build of a Plugin Server must give the same bytes on any machine,
  macOS or CI's Linux, or the check fails for nothing. A test holds it to
  that. If that proves fragile, CI builds and commits each Release instead.
- A change to anything a Plugin Server bundles, a shared package included,
  needs a Release in the same PR.
