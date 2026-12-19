# @kestack/connect-cloud

Introduces your Computers to the Connect UI, and keeps what you chose

## Big picture

The one part on Cloudflare. It answers the Launcher, the Connect server and the
Connect UI, each at its own path and through its own contract in
[`contracts/`](../contracts/README.md). It asks nobody.

It keeps, for each User, the version of Connect they chose, and one record for
each of their Computers: what its Launcher said, its version and problem,
and what its Connect server said, its name, version, and whether it is Online,
with its address and key, or Offline, with why. The Connect UI can only ask
what it is, for now.

```
src/
├── rpc/for-<part>/     answers each part
├── services/
│   ├── users/          the Connect a User chose, and their Computers
│   └── releases/       every Connect there is to download
├── db/                 the one table, on D1
├── worker.ts           runs it on Cloudflare
└── test-cloud.ts       the same Cloud for tests, without Cloudflare
```

It runs only on this machine: no stage but `local` can be deployed. The words
are in [CONTEXT.md](../CONTEXT.md), and the rules in [AGENTS.md](../AGENTS.md).

## Usage

### Run it

```sh
pnpm -F @kestack/connect-cloud dev
```

- It listens on `localhost:14500`, with a real Worker, a real D1 in a local file,
  and nothing deployed. Signing in goes through `auth.kishore.computer`.
- It first builds the Connect server, and serves it as the only release.
- `/contracts.json` is every contract, with its versions.

### Run it without Cloudflare or an account

```sh
pnpm -F @kestack/connect-cloud dev:test
```

- It is the real Cloud, not a stand-in for it: only the table, the sign-in and
  the releases are its own, in memory.
- It listens on `localhost:14500` and signs everyone in as Ada. Nothing is kept
  when it stops.
- Its page has a button for what is hard to make happen: publish a newer
  Connect, publish a broken one, or stop a Computer.
