# Agent rules for Connect V2

Connect built again from scratch. The old one, in [`connect/`](../connect/), is
there only to read for ideas: never import it, change it or follow its rules.
This file holds only what the user has decided. Ask before settling anything
it does not say. The words are in [CONTEXT.md](CONTEXT.md).

## The folders come first

**The right folder structure is what we aim for.** The folders should tell the
story: someone reading only their names sees what the parts are and how they
connect.

- The first thing to discuss for any change is its folder structure. Show the
  user the tree, one line of purpose for each folder, and agree on it before
  writing code.
- If a part has no clear place, or its name needs explaining, the structure is
  wrong. Fix that first.

## The parts

Cloud introduces the Server and the Hub, which then talk directly. The
Launcher downloads the Server and keeps it running. Apps run on both.

```
cloud/             on Cloudflare: introduces everyone, keeps the User's choices
├── contract/
│   ├── launcher/  which Server should I run?   (never breaks)
│   ├── server/    my address, which apps to run
│   └── hub/       my Computers, my choices
└── worker/        Cloud itself
launcher/          the CLI from npm: signs in, keeps the Server up to date
└── contract/      for the Server: token, check (never breaks)
server/            on each Computer, downloaded by the Launcher
└── contract/
    ├── host/      for an app's server
    └── api/       for the Hub
hub/               what the User sees, and where apps are managed
└── contract/
    └── host/      for an app's ui
apps/<name>/
├── server/        runs inside server/
├── ui/            shows inside hub/
└── contract/
    └── api/       for its own ui
release/           versions: works them out and checks them
```

Only the contracts and `release/` are built so far.

- **A `contract/` belongs to the part that answers it.**
- `host/` is what an app may ask of the place it runs in. `api/` is what a
  screen may ask its own server.
- "The Server" is Connect's. An app's is always "the app's server".

## Provides and depends on

- **A part provides what is in its own `contract/`.**
- **A part depends on the contracts of others that it calls.** Never on its
  own.

| Part         | Provides                    | Depends on                                   |
| ------------ | --------------------------- | -------------------------------------------- |
| Cloud        | `launcher`, `server`, `hub` | nothing                                      |
| Launcher     | its contract                | Cloud's `launcher`                           |
| Server       | `host`, `api`               | Cloud's `server`, and the Launcher's         |
| Hub          | `host`                      | Cloud's `hub`, and the Server's `api`        |
| App's server | `api`                       | the Server's `host`                          |
| App's ui     | nothing                     | the Hub's `host`, and its own server's `api` |

- A part imports its own code and the contracts it depends on, nothing else.
  Lint refuses the rest, in `connectParts` of
  [vite.config.ts](../../vite.config.ts).
- A contract imports nothing of Connect. Two contracts may repeat a shape:
  sharing it would tie their versions together.
- An app never imports another. `release/` is for CI and Cloud only.

## What each contract holds

| Contract         | Who asks        | Calls                                                                                      |
| ---------------- | --------------- | ------------------------------------------------------------------------------------------ |
| Cloud `launcher` | the Launcher    | `Latest`                                                                                   |
| Cloud `server`   | the Server      | `Join`, `Tunnel`, `SetAddress`, `Apps`                                                     |
| Cloud `hub`      | the Hub         | `Overview`, `Pass`, `ChooseConnect`, `ChooseApp`, `TurnApp`, `RemoveApp`, `RemoveComputer` |
| Launcher         | the Server      | `Token`, `Place`, `Check`                                                                  |
| Server `host`    | an app's server | `Place`, `SetStatus`                                                                       |
| Server `api`     | the Hub         | `Status`, `Check`                                                                          |
| Hub `host`       | an app's ui     | `Look`, `Computers`, `Reach`                                                               |

- **Nobody keeps a line open to Cloud.** The Launcher and the Server ask when
  they start, once an hour, and when told to check.
- **`Check` is safe to call any number of times.** It names no version: the
  Launcher always asks Cloud what to run.
- **Connect never carries an app's calls.** `Reach` gives an app's ui the
  address of its own server on one Computer, and a short-lived pass. They then
  talk directly, in their own way, large files included.

## The two contracts that must never break

**Cloud's contract for the Launcher, and the Launcher's contract for the
Server, must be extremely stable.** Breaking either means every User installs
the Launcher again by hand, on every Computer.

- Keep both as small as they can be. Anything that can live in the Server does.
- Adding to them is not free either: a Server that needs a new Launcher call
  will not run on the Launchers already installed.
- **An existing call never changes, not even by a new optional field.** Add a
  new call. CI refuses anything else, and no approval gets past it.
- Connect therefore always depends on the first Launcher, `1.0.x`. The Server
  may use a newer Launcher call only if it also works without it.
- Never change either without the user.

## What moves together

- **Connect is one version: its Server and its Hub.** The User chooses it and
  Cloud keeps the choice. Cloud serves the Hub of that version, and each
  Computer runs the Server of that version.
- **An app is one version: its ui and its server.** It works the same way.
- **The User updates both from Connect's own screens.** Updating one half
  always updates the other.
- **An app's ui never talks to another version of its server.** A Computer that has
  not caught up cannot be used in that app until it has.
- So an app's ui and server may change how they speak to each other freely.
- The Hub and every app's ui are kept on the device and open offline.

## Contracts go one way

One side asks and the other answers, so a contract is one list of calls.
Nothing is ever called the other way.

- **Everything that crosses between two parts is in a contract**, as a call.
  What cannot be one, such as how a connection is first made, is kept small
  and never changes.
- Every failure a person may see is `Refused` with `why`, so a new reason is
  never a new error, which would be a break.
- A call removed is a break. A call added is not.
- A choice added to an answer is a break, as an older app cannot read it. A
  choice removed is not. In what a layer asks it is the other way round. To
  avoid the break, add a new call.
- A new field is always optional, even where an older layer would ignore it.
- Both `host/` contracts count towards Connect's one version, so an app fits
  Connect or it does not. An `api/` counts towards nothing: both its sides
  always ship together.

## Versions and releases

| File in `release/releases/` | What counts                            | Depends on                  |
| --------------------------- | -------------------------------------- | --------------------------- |
| `cloud-launcher.json`       | Cloud's `launcher`                     | nothing                     |
| `cloud-connect.json`        | Cloud's `server` and `hub`             | nothing                     |
| `launcher.json`             | the Launcher's contract                | `cloud-launcher`            |
| `connect.json`              | the Server's and the Hub's `host/`     | `cloud-connect`, `launcher` |
| `<app>.json`                | nothing, so only its last number moves | `connect`                   |

- **What a part provides decides how its number moves**: a break is a major, an
  addition a minor, anything else a patch.
- **What it depends on only says whether it needs a new release.** When Cloud
  breaks Connect, Connect needs one, a patch, and the apps notice nothing.
- Cloud has two numbers, as breaking the Hub must not look like breaking the
  Launcher.
- `2.4.x` means 2.4 or any later 2, never 2.3 or 3.0.
- A bug in what a call does is not a break.
- **No entry, no release.** Changed code ships when its part gains an entry.
- **Write only `why`**, with
  `pnpm -F @kestack/connect-v2-release release <name> --why "The reason"`. It
  works out the number, what changed and whether that is a major or a minor.
  Never edit a file by hand.
- **A live entry never changes.** A deploy joins every file into one
  `releases.json` that Cloud serves, and the next change is compared with that
  live file, never with Git history.
- Until the first deploy nothing is live, so a contract may still change
  freely. Its 1.0.0 entry must be written again, or CI fails.
- All of this lives in `release/`. Never write a second version check.

## Never without the user

- Ship a change that breaks a contract.
- Change how versions are worked out, compared or approved, or anything in
  `.github/`.
- Deploy to production, approve a deploy, or act as the user's admin account.

## Not now

Chat, and versions of an app's saved data.
