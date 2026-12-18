# @kestack/connect-cloud

Introduces your Computers to the Connect UI, and keeps what you chose

## Big picture

The one part on Cloudflare. It answers the Launcher, the Connect server and the
Connect UI, each at its own path and through its own contract in
[`contracts/`](../contracts/README.md). It asks nobody.

For now it only says what it is, and runs only on this machine. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules in [AGENTS.md](../AGENTS.md).

## Usage

### Run it

```sh
pnpm -F @kestack/connect-cloud dev
```

- It listens on `localhost:14500`, with a real Worker and nothing deployed.
- `/releases.json` is the newest version of each contract.
