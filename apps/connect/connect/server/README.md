# @kestack/connect-server

Connect's half on a Computer: runs each app's server, and answers the Connect UI

## Big picture

Half of Connect; [`connect/ui`](../ui/README.md) is the other, and both are one
version. It is a Kabuki app with no screen: its root Actor asks Cloud and the
Launcher, and `src/rpc/` answers the Connect UI and each app's server.

For now it says what it is, asks the others the same, and tells the Launcher once
it is ready. The words are in
[CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-server dev
```

- Cloud and the Launcher are fakes inside it, so it needs nothing running.

### Run it for real

```sh
pnpm -F @kestack/connect-cloud dev:test
pnpm -F @kestack/connect dev
pnpm -F @kestack/connect-server dev:real
```

- It listens on `localhost:14502`, and says so as it reaches each part.

### Build the file the Launcher downloads

```sh
pnpm -F @kestack/connect-server bundle
```

- `dist/connect-server.mjs` is all of it in one file, and `dist/release.json`
  says its version, its SHA-256 and the Launcher it needs.
