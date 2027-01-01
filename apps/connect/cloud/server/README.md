# @kestack/connect-cloud-server

Introduces your Computers to your screens, and keeps what you chose

## Big picture

Half of Cloud; [`cloud/ui`](../ui/README.md) is the other, and both go live
together, always the newest. It runs on Cloudflare. It keeps two things: your
**computers**, and the **release** you are on. It asks a Computer only for
an AI, whose calls it passes on.

```
src/
├── worker.ts                 starts here on Cloudflare: gives the parts their database and bucket
├── api/                      everything that can be asked, by address
│   ├── rpc/
│   │   ├── for-launcher/         CheckIn: run this Connect, stop, or sign out
│   │   ├── for-connect-server/   CheckIn: run these Apps, update, or stop
│   │   ├── for-cloud-ui/         the Connect you are on, and Update for when it does not open
│   │   ├── for-connect-ui/       your computers, the Apps, what an update holds, and every button
│   │   └── shared/               what all four need: what Cloud is, and who is asking
│   ├── for-ai/               /mcp: an AI signs in here, and uses the Apps on your computers
│   └── downloads/            the released files, for computers and browsers
├── services/                 the decisions, which api/ only asks for
│   ├── computer-tools/       asks the computers that are online for their tools, one of each name
│   ├── computers/            checking in, Apps running or stopped, stop, start, remove
│   └── releases/             which Connect and which build of each App you are on, and Update
├── db/                       one table with two records: User and Computer
├── fake/                     Cloud in a page, for the apps on fakes
└── index.ts                  the parts without Cloudflare, for the deploy and the upgrade tests
```

A request goes one way, down: `worker.ts` → `api/` → `services/` → `db/` or the
bucket.

- **Every call but `About` needs a sign-in.** A Computer is found by its User
  and its ID, so nobody reaches another User's.
- **An AI is someone else's app**, so it has only the permissions you gave it on
  the Auth Worker's page. How it reaches an App is in
  [docs/apps.md](../../docs/apps.md#7-how-an-ai-uses-an-app).
- **`downloads/` is a plain address, not a call.** A Computer downloads Connect
  and Apps from it, and a browser downloads the Connect UI and each App's
  UI. It answers `/releases/<key>` for the three kinds of file in the bucket, and
  nothing else.
- **One Connect for each User, and one build of each App**, each by the hash of
  the release it is from. A User starts on a Connect when their first Computer signs in: the latest, or on a preview or staging, the
  one production offers. `Release.Update` moves Connect
  and every App to the latest, and `Apps.Update` one App alone; nothing else does.
- **Which Apps run is kept for each Computer**, and changed one at a time.
- **How the bucket keeps releases** is in
  [`@kestack/connect-releases`](../../releases/README.md).

The words are in [CONTEXT.md](../../CONTEXT.md), and the rules in [AGENTS.md](../../AGENTS.md).

## Usage

### Run it

Start `connect/cloud-server` in DevTools' Workbench, as
[Try it](../../AGENTS.md#try-it) says. It is the real Worker, with a real D1 and
R2 in local files, and nothing deployed.

- It takes `PORT` and `AUTH_URL`, with no default for either.
- `build` builds the Connect server, the Connect UI and every App, and each start
  offers them as a release from the local bucket.
- To try an update, change Connect or an App and start `connect/cloud-server`
  again.
