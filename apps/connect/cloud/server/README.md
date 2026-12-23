# @kestack/connect-cloud-server

Introduces your Computers to the Cloud UI, and keeps what you chose

## Big picture

Half of Cloud; [`cloud/ui`](../ui/README.md) is the other, and both go live
together, always the newest. It runs on Cloudflare and only ever answers: it
asks nobody. It keeps two things, which are its two services: your
**computers**, and the **releases** there are to run on them.

```
src/
├── worker.ts                 starts here on Cloudflare: gives the parts their database and bucket
├── api/                      everything that can be asked, by address
│   ├── rpc/
│   │   ├── for-launcher/         CheckIn: run this Connect, stop, or sign out
│   │   ├── for-connect-server/   CheckIn: run these Apps, or stop
│   │   ├── for-cloud-ui/         your computers and versions, and every button
│   │   └── shared/               what all three need: what Cloud is, and who is asking
│   └── downloads/            the released files, for computers and browsers
├── services/                 the decisions, which api/ only asks for
│   ├── computers/            checking in, Apps running or stopped, stop, start, remove
│   └── releases/             which versions you are on, and Update
│       ├── bucket/           where the files and the list of them are kept
│       └── publish/          puts a new build in the bucket, when Cloud is deployed
├── db/                       one table with two records: User and Computer
└── index.ts                  the parts without Cloudflare, for the Cloud UI's fake world
```

A request goes one way, down: `worker.ts` → `api/` → `services/` → `db/` or the
bucket.

- **Every call but `About` needs a sign-in.** A Computer is found by its User
  and its ID, so nobody reaches another User's.
- **`downloads/` is a plain address, not a call.** A Computer downloads Connect
  and Apps from it, and a browser loads an App's UI with a `<script>`. Neither
  can make an RPC call for a file. It serves only files the list names.
- **The bucket holds one list, `releases.json`**, written last, so a release
  half uploaded is never seen. The files are `connect/<version>/<sha256>/` and
  `apps/<id>/<version>/`, and none is ever overwritten.
- **`UpdateApp` moves one App** to its latest version, unless that needs a newer
  Connect than the User is on.
- **`Update` copies the latest of everything** onto the User. Nothing moves to a
  newer version before that. A Connect built again under the same version, which
  only happens on this machine, reaches a Computer at its next check.
- **Publishing refuses** an App version not higher than the latest, and a Connect
  that any App, new or already published, does not fit. A refusal publishes nothing.

It runs only on this machine: no stage but `local` can be deployed. The words
are in [CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it

Start `connect/cloud-server` in DevTools' Workbench, as
[Try it](../../AGENTS.md#try-it) says. It is the real Worker, with a real D1 and
R2 in local files, and nothing deployed.

- It takes `PORT` and `AUTH_URL`, with no default for either.
- `build` builds the Connect server and every App, and each start publishes what
  is new to the local bucket.
- To try an update, raise the `version` in the `package.json` of the Connect
  server or of an App, and start it again.
- `/contracts.json` is every contract, with its versions.
