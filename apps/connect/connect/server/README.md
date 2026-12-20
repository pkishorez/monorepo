# @kestack/connect-server

Connect's half on a Computer: runs each app's server, and answers the Connect UI

## Big picture

Half of Connect; [`connect/ui`](../ui/README.md) is the other, and both are one
version. It is a Kabuki app with no screen: its root Actor asks Cloud and the
Launcher, and `src/rpc/` answers the Connect UI and each app's server.

```
src/
├── actor-server/   Starting → Connecting → Online, or Outdated, or Stopping
├── rpc/            answers the Connect UI and each app's server
├── services/
│   ├── cloud/      tells Cloud how to reach this Computer
│   ├── launcher/   gets the setup, and asks the Launcher to check with Cloud
│   └── tunnel/     the free Cloudflare tunnel, through cloudflared
└── main.ts         gets its setup from the Launcher, then runs the Actor
```

It starts with only the Launcher's address and a key. With them it asks the
Launcher for the rest, and stops at once if it cannot: the Launcher then starts
it again. It meets Cloud and the Launcher, opens a tunnel to its own port, and
tells Cloud the address once cloudflared is connected, with a key made fresh on
each start. cloudflared is downloaded once, pinned to one version by its
SHA-256; what it and the system do is in [docs/tunnel.md](docs/tunnel.md). The words are in
[CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it alone

```sh
pnpm -F @kestack/connect-ui dev
```

- The Connect UI's fake runs this Connect server in the page, started by the
  Launcher, with Cloud, over a fake network. Its tunnel is the local one.
- `runServer`, from this package, is the whole program without Node, so the
  page runs it as a computer would.

### Run it for real

```sh
pnpm -F @kestack/connect-cloud dev:test
pnpm -F @kestack/connect-server dev:real
```

- Only the Launcher can start it, as only the Launcher holds its setup, so
  `dev:real` runs the real Launcher. It downloads this Connect from the test
  Cloud, which built it, and runs it.
- It opens no tunnel: locally its address is its own `http://127.0.0.1:<port>`.

### Build the file the Launcher downloads

```sh
pnpm -F @kestack/connect-server bundle
```

- `dist/connect-server.mjs` is all of it in one file, and `dist/release.json`
  says its version, its SHA-256 and the Launcher it needs.
