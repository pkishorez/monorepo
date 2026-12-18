# @kestack/connect-server

Connect's half on a Computer: runs each app's server, and answers the Connect UI

## Big picture

Half of Connect; [`connect/ui`](../ui/README.md) is the other, and both are one
version. It is a Kabuki app with no screen: its root Actor asks Cloud and the
Launcher, and `src/rpc/` answers the Connect UI and each app's server.

For now it only says what it is and asks the others the same. The words are in
[CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-server dev
```

- Cloud and the Launcher are fakes inside it, so it needs nothing running.

### Run it for real

```sh
pnpm -F @kestack/connect-cloud dev
pnpm -F @kestack/connect-launcher dev
pnpm -F @kestack/connect-server dev:real
```

- It listens on `localhost:14502`, and says so as it reaches each part.
