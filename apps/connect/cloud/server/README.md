# @kestack/connect-cloud-server

Introduces your Computers to the Cloud UI, and keeps what you chose

## Big picture

Half of Cloud; [`cloud/ui`](../ui/README.md) is the other, and both go live
together, always the newest. It runs on Cloudflare. It answers the Launcher, the Connect server and the
Cloud UI, each at its own path and through its own contract in
[`contracts/`](../../contracts/README.md). It asks nobody.

It keeps, for each User, one record of what they chose: the version of Connect,
and each App with its version, the Computers it is turned on or off for, and
whether it goes on a Computer that signs in later. It keeps one record for each
of their Computers too: what its Launcher said, its version and problem, and
what its Connect server said, its name, version, and whether it is Online, with
its address and key, or Offline, with why.

```
src/
├── rpc/for-<part>/     answers each part
├── http/app-files/     serves each App's three files, to anyone, for ever
├── services/
│   ├── users/          what a User chose, their Computers, and the Apps each runs
│   ├── releases/       every Connect there is to download, and what it provides Apps
│   └── catalog/        every App version, read from R2
├── db/                 the one table, on D1
├── publish-apps/       the deploy's step that puts each new App version in R2
├── handler.ts          sends each request to its answer
├── worker.ts           runs it on Cloudflare
└── test-cloud.ts       the same Cloud for tests, without Cloudflare
```

- **One record, one write.** `Choose` takes the whole record. It refuses a
  Connect or an App version that is not there, and an App whose `needs` the
  chosen Connect's `provides` do not fit, with the words of
  `needsMessage`; then it saves it all at once.
- **An App runs on a Computer** that is in its list and turned on, or that is
  not in its list when `onNewComputers` is true. So a Computer that signs in
  later gets those Apps with no write. `WantedApps` tells a Computer its Apps,
  with where to download each.
- **An App version is three objects in R2**, `apps/<id>/<version>/app.json`,
  `server.mjs` and `ui.mjs`, written once by the deploy and never changed.
  `/apps/<id>/<version>/<file>` serves them with CORS open to every origin, to
  be kept for ever.
- **The deploy publishes every App** with the Action `PublishApps`: a version
  already in R2 is skipped, and one not higher than the latest, or whose
  `needs` the latest Connect does not fit, is refused, publishing nothing.
  How is in [docs/apps.md](../../docs/apps.md#3-how-an-app-is-published).

It runs only on this machine: no stage but `local` can be deployed. The words
are in [CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it

```sh
PORT=14500 AUTH_URL=https://auth.kishore.computer pnpm -F @kestack/connect-cloud-server dev
```

- It listens on `PORT`, with a real Worker, a real D1 in a local file, and
  nothing deployed. Signing in goes through the Auth Worker at `AUTH_URL`.
  It has no default for either.
- It first runs `build`: the Connect server, which Cloud serves as the only
  release, and every App. `start` runs what is already built.
- It publishes each new App version to its local R2 bucket.
- `/contracts.json` is every contract, with its versions.

### Run it without Cloudflare or an account

```sh
PORT=14500 pnpm -F @kestack/connect-cloud-server dev:test
```

- It is the real Cloud, not a stand-in for it: only the table, the sign-in and
  the releases are its own, in memory.
- It listens on `PORT` and signs everyone in as Ada. Nothing is kept
  when it stops.
- It builds every App in `apps/connect/apps/` and publishes each with the
  deploy's own `publishApps`, into a bucket in memory, as the only version
  of it.
- Its page has a button for what is hard to make happen: publish a newer
  Connect, publish a broken one, or stop a Computer.
