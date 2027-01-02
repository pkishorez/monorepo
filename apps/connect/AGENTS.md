# Agent rules for Connect

Connect built again from scratch. The one before it is only in Git, to read for
ideas: `git show e7604313a:apps/connect/<path>`. Never follow its rules. This
file holds only what the user has decided. Ask before settling anything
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

Cloud introduces a Computer to the User's screens, which then talk directly. The
Launcher downloads the Connect server and keeps it running, and the Cloud UI
downloads the Connect UI and shows it. Apps run on both. How an App is made,
released, run and shown is the story in [docs/apps.md](docs/apps.md).

```
contracts/src/     everything one part may ask another, one folder for each pair
├── cloud-server/
│   ├── for-launcher
│   ├── for-connect-server
│   ├── for-cloud-ui
│   └── for-connect-ui
├── cloud-ui/
│   └── for-connect-ui
├── launcher/
│   └── for-connect-server
├── connect-server/
│   ├── for-connect-ui        (both in one release: no revisions)
│   └── for-app-server
└── connect-ui/
    └── for-app-ui
contracts/about/          the one call they share, which never changes
contracts/connect/        the Connect number an App is built for
contracts/compatibility/  says whether a provider must be updated first
contracts/mcp/            how one part offers tools for an AI, and another passes them on
contracts/cards/          what an App's tool answers for the cards of a chat
contracts/generate/       works out each contract's revisions from the `connect-prod` Git tag, and refuses a break
releases/          what a release is, the bucket that keeps every one, and publishing
cloud/             the website; its two halves always go live together, always the newest
├── server/        on Cloudflare: introduces everyone, keeps the User's choices and every release, and is where an AI comes in
└── ui/            the page: signs in, keeps accounts, downloads and shows the Connect UI
alchemy.run.ts     ConnectCloud stack: publishes a release and deploys Cloud, per stage
bring-computer/    how to bring a Computer, drawn by both UIs: Cloud's for the first, Connect's for another
launcher/          the CLI from npm: signs in, keeps the Connect server up to date
connect/           what the User updates, as one
├── server/        on each Computer: runs the Apps
├── ui/            every screen after the sign-in, Apps included; its rules are in DESIGN.md
└── sdk/           the Connect SDK, the one package an App imports
apps/<id>/         one official App each, such as apps/todos/
```

- **Run locally, a part takes its addresses only from its env**: `PORT`,
  `CLOUD_URL`, `AUTH_URL` (`VITE_CLOUD_URL` and `VITE_AUTH_URL` in the Cloud UI) and, for the
  Launcher's files, `KESTACK_HOME`. None has a default address of another
  part; the repo's [workbench.ts](../../workbench.ts) says which part gets what.
- **Two packages are published**: `@kestack/connect`, the Launcher, as one
  file with nothing to install beside it, and `@kestack/connect-sdk`, the
  Connect SDK, with its own `0.0.x` version. Every other package here is
  private, every App included.
- **A changeset for anything the Launcher bundles also names
  `@kestack/connect`**, such as a fix in `cli-platform`. Without it, the fix
  never reaches a User.
- **The names are fixed**: `cloud-server`, `cloud-ui`, `launcher`,
  `connect-server`, `connect-ui`, `app-server`, `app-ui`, `connect-sdk`. Never "the Server" or "the UI" alone,
  as each could be two things.
- `contracts/src/<who answers>/for-<who asks>/`. Each contract is for exactly
  those two, and holds its `contract.ts`, `deprecated.ts` and `revisions.json`.
  Only `connect-server/for-connect-ui` has the first alone.
- An app's own contract stays in the app: nobody else may ask its server.

### Inside a part

```
rpc/for-<part>/     I answer my contract for this part
services/<part>/    I ask this part
```

Each sits as deep as its users allow, as in
[docs/folders.md](../../docs/folders.md): the Launcher's `rpc/` is in
`src/launcher/`, and Cloud's in `src/api/`.

- The Launcher, the Connect server, the Cloud UI and the Connect UI are Kabuki apps, and so is
  every app's UI, so each of their services has a `contract/` and a `real/`.
  A second implementation that also runs in a page sits beside them, as the
  Connect server's `tunnel/local/`. One only for the Workbench does too, as
  `tunnel/portless/`.
  Only `real/`, `rpc/` and a service's `contract/` import a contract.
- **Each app runs alone.** An app is its own UI and its own servers, which run
  for real in the page. Everything else is a Fake:

  | App                                                              | Runs for real                                | Is pretended                             |
  | ---------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------- |
  | [Cloud](cloud/ui/README.md)                                      | the Cloud UI, Cloud                          | the sign-in, and Connect after it opens  |
  | [Connect](connect/ui/README.md)                                  | the Connect UI, a Launcher, a Connect server | Cloud's page, what is released, its Apps |
  | [Todos](apps/todos/README.md), [Library](apps/library/README.md) | its UI and its server                        | Connect, with two Computers              |

- **Where one app ends, the next is a dummy.** Cloud ends once Connect says
  `Screen.Ready`: what is under it says **Connect opens here**. Nobody makes one
  world of two apps; the real ones together are a [Scenario](scenarios/README.md).
- **Three seams join them**, and at each the pretend one must act as the real one:
  Connect's screen in Cloud, Cloud's page around Connect, and Connect around an App.
  The contract is the real one on both sides, so a changed call fails the types.
  The pretend Connect in Cloud passes over the real port too; Cloud's page around
  Connect and the pretend Apps do not, and tests cover those ports.
- So each part keeps its program free of Node: `runLauncher` and `runServer`
  take what Node gives from `main.ts`, and each package's `src/index.ts` or
  `/fake` is the door the page imports.
- Cloud is not Kabuki. An App's server that runs long work, such as a download,
  a transcription or an agent's session, runs it on Kabuki, as Library does.
  One that only answers calls, such as Todos, does not need it.

## Who may ask whom

| Contract                          | Answers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Asks           |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `cloud-server/for-launcher`       | `Computer.CheckIn`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `cloud-server/for-connect-server` | `Computer.CheckIn`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `cloud-server/for-cloud-ui`       | `Release.Get`, `Release.Update`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `cloud-server/for-connect-ui`     | `Computers.Get`, `.Start`, `.Stop`, `.Remove`, `.MakePrimary`; `Apps.Get`, `.Add`, `.Update`, `.Start`, `.Stop`, `.Remove`; `LocalApps.Add`; `Favourites.Get`, `.Save`, `.Move`, `.Remove`; `Release.Get`, `.Update`                                                                                                                                                                                                                                                                                                                                                          |
| `cloud-ui/for-connect-ui`         | the Cloud UI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | the Connect UI |
| `launcher/for-connect-server`     | `Setup.Get`, `Cloud.Check`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `connect-server/for-connect-ui`   | `Apps.Watch`, `LocalApps.Reload`, `.Stop`, `Folders.Get`, `AppData.Delete`, `Agents.Watch`, `.Providers`, `.Add`, `.Rename`, `.Check`, `.SignIn`, `.GiveCode`, `.StopSignIn`, `.UseKey`, `.Remove`, `.InstallClaudeCode`, `.UpdateClaudeCode`, `Chats.Watch`, `.Messages`, `.Links`, `.Start`, `.Send`, `.Stop`, `.Answer`, `.Decide`, `.Change`, `.Rename`, `.Remove`, `.Restore`, `Uploads.Open`, `.Part`, `.Remove`, `Cards.Page`, `.Call`, `Schedules.Watch`, `.Change`, `.Remove`, `.Restore`, `Memories.Watch`, `.Add`, `.Change`, `.Forget`, `.Restore`, `Cloud.Check` |
| `connect-server/for-app-server`   | `Setup.Watch`, `Crash.Report`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `connect-ui/for-app-ui`           | the Connect UI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | every App UI   |

- **The Cloud UI knows nothing of what Connect can do.** What it asks
  Cloud is only what release a User is on, and `Update` for when a Connect UI
  does not open or broke. Until a first Computer signs in there is no release, and it says
  how to connect one. The Connect UI's calls to Cloud pass through it as
  text, to be signed: the sign-in never leaves the Cloud UI.
- An App asks only through the Connect SDK, which carries those last two
  contracts inside it. The SDK is the guest, not the App.
- Only those two may import a contract. The exceptions, such as the Cloud UI for
  that one address, the Launcher's upgrade test and the Fakes that stand for
  another part, say why in their guest list.
  Monoverse refuses anyone else, from the guest lists in [contracts/monoverse.json](contracts/monoverse.json). A new
  contract gets its guest list with it: one without a list is open to everyone.
- A contract imports nothing of Connect. Two contracts may repeat a shape:
  sharing it would tie their revisions together.
- An app never imports another.

## What each contract holds

**Every contract but `connect-server/for-connect-ui` holds `About`**: the name
and the description of the part that answers, `revision`, the newest it answers,
and `minRevision`, which is always 1.

**`About` never changes**, not even by an optional field. It is how a very old
part and a very new one learn who is behind. It is written once, in
`contracts/about/`, and `generate` refuses any change to it.

**Every other call is named `Category.Verb`**, and a new one is too: `Watch`
streams what is true now, `Hold…` lasts while its stream is open, `Get` reads
once, and any other verb does something and answers once. An answer that carries
something is an object. More is in the
[contracts' README](contracts/README.md#how-a-call-is-named).

| Contract                          | Calls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cloud-server/for-launcher`       | `Computer.CheckIn`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `cloud-server/for-connect-server` | `Computer.CheckIn`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `cloud-server/for-cloud-ui`       | `Release.Get`, `Release.Update`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `cloud-server/for-connect-ui`     | `Computers.Get`, `.Start`, `.Stop`, `.Remove`, `.MakePrimary`; `Apps.Get`, `.Add`, `.Update`, `.Start`, `.Stop`, `.Remove`; `LocalApps.Add`; `Favourites.Get`, `.Save`, `.Move`, `.Remove`; `Release.Get`, `.Update`                                                                                                                                                                                                                                                                                                                                                          |
| `cloud-ui/for-connect-ui`         | below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `launcher/for-connect-server`     | `Setup.Get`, `Cloud.Check`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `connect-server/for-connect-ui`   | `Apps.Watch`, `LocalApps.Reload`, `.Stop`, `Folders.Get`, `AppData.Delete`, `Agents.Watch`, `.Providers`, `.Add`, `.Rename`, `.Check`, `.SignIn`, `.GiveCode`, `.StopSignIn`, `.UseKey`, `.Remove`, `.InstallClaudeCode`, `.UpdateClaudeCode`, `Chats.Watch`, `.Messages`, `.Links`, `.Start`, `.Send`, `.Stop`, `.Answer`, `.Decide`, `.Change`, `.Rename`, `.Remove`, `.Restore`, `Uploads.Open`, `.Part`, `.Remove`, `Cards.Page`, `.Call`, `Schedules.Watch`, `.Change`, `.Remove`, `.Restore`, `Memories.Watch`, `.Add`, `.Change`, `.Forget`, `.Restore`, `Cloud.Check` |
| `connect-server/for-app-server`   | `Setup.Watch`, `Crash.Report`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `connect-ui/for-app-ui`           | below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

`cloud-ui/for-connect-ui` is what only the page can do: `Release.Get`, which
Connect server file it goes with; `Cloud.Ask`, which signs a call;
`Accounts.Watch`, `.Add`, `.SwitchTo`, `.SignOut` and `.SignOutAll`; and
`Release.Check`, asked after an update, on which the page
reads the User's release again. If it changed, the page downloads the new
Connect UI, then reloads, and never answers. The Connect UI runs in
the page itself, so it uses the device directly: downloads, rows, Back and
haptics are no calls.

`connect-ui/for-app-ui` is what the Connect UI does for an App, whose frame can do
none of it, by category: `Computers.*`, the ones that run it and how to reach
each; `Screen.*`, its edges and Back; `Files.*`, its files on this device;
`Haptics.*`; `Release.*`, whether it has an update, checking for one, and starting it; `Things.*`, the thing the address names, and saying which one the App shows, or none; and `Replica.*`, its rows on this device. Each call is in the [contracts' README](contracts/README.md#kestackconnect-contractsconnect-uifor-app-ui). An App names a file by its Computer and path, never by an address.

- **Cloud holds what should run; the Connect server makes it so.** Every change
  goes to Cloud first, then the Computer is told to `Cloud.Check`. A Connect
  server has no call that adds, stops or removes an App, so there is one source
  of truth. What it may be told directly is about code only it has: to build a
  Local App again. A Computer that is offline takes the change up when it is back.
- **One Connect and one build of each official App per User**, for every Computer: an App's
  screen may show several Computers at once. Which Apps a Computer has, and whether each runs, is for
  that Computer alone.
- **Nobody keeps a line open to Cloud.** The Launcher checks in when it starts,
  once an hour, when its problem changes, and when Connect tells it to. The
  Connect server checks in when what it says changes, every five minutes, and when
  the Connect UI tells it to.
- **`Cloud.Check` is safe to call any number of times.** It names nothing:
  whoever is told always asks Cloud what to do. The Connect UI tells each
  Computer's Connect server after a change; a Connect server tells its
  Launcher. The Connect server alone also hears of the User's other Computers.
- **Connect never reads what an App's UI and server say.** The Connect server
  forwards `/apps/<id>/*` to that App server's port as bytes, its prefix taken
  off, large files included.
- **Connect knows an App's tools only by their names and descriptions.** It
  lists them for an AI at `/mcp` and passes each call on; it never looks inside.
  What an App can do is in [its contract](docs/apps.md#3-what-an-app-can-do).
- **Someone else's AI comes in through Cloud, and nowhere else.** It signs in as someone
  else's app at Cloud's `/mcp`, and Cloud passes its calls to the User's Computers
  that are online. This is the one time Cloud asks a Computer; it keeps nothing
  of what is said. How is in [docs/apps.md](docs/apps.md#7-how-an-ai-uses-an-app).
- **A User's Computers trust each other fully.** Cloud gives each one the address
  and key of the others, and they talk directly, for the Assistant's agents.
- **A Computer has one key**, for the Connect UI's calls and for `/mcp` alike.
- **The Computer's key never reaches an App**, nor an AI. An agent of the Assistant
  gets a key for its chat's `/mcp/chats/<chat>`, which ends with Connect. An App server gets a pass for
  one start, and a key of its own; an App UI gets only its own server's
  address and key.

## How the Launcher keeps Connect running

- **It never goes back to an older Connect by itself.** A Connect that does not
  start is started again, ever more slowly, and Cloud hears why. The fix is a
  newer Connect. A slow start is never killed: it may be moving its data.
- **The new Connect is downloaded before the old one stops.** A download that
  fails changes nothing.
- **The Launcher never calls Connect.** It starts Connect with only its own
  address and a key, `LAUNCHER_URL` and `LAUNCHER_KEY`. Connect gives the key
  back in `Setup.Get` and gets the Computer's ID, the sign-in token, Cloud's
  address and the environment. The Launcher's port is open to the whole
  Computer, so it answers `Setup.Get` only with the key.
- **It starts the last Connect it installed at once**, then asks Cloud which one
  to run. So Connect comes up without Cloud, or when a newer one does not
  download.
- **A new sign-in starts Connect anew.** A person signs in from a terminal, and
  the Launcher in the background notices within seconds.
- **A Worker tries once, and says how it went in a Message**, a crash included.
  The Launcher decides when to try again.
- **A Launcher too old for the Connect chosen keeps the old one running**, and
  says to run `npx @kestack/connect` again. It compares its own revision to the
  `launcherRevision` Cloud answers beside the file.
- **Connect never outlives the Launcher.** The system ends both together, on
  macOS and on Linux, even when the Launcher crashes.

## Who speaks for the Computer

**Connect speaks for the Computer. The Launcher speaks only when Connect
can't.** Both write the same record in Cloud, found by the Computer's ID.

- **The Launcher makes the Computer's ID**, once, in its folder, and keeps it
  for good: a Computer that signs in again is the same Computer.
- **The Launcher tells only its problem**: a Connect that does not download, does
  not stay up, or needs a newer Launcher. `Computer.CheckIn` sends it, or none, and
  Cloud answers `Run` with the Connect to run, or `Stop`.
- **Connect tells the rest**: which Connect server file it is, and whether it is `Online`, with its
  address and key, or `Offline`, with why. Its `Computer.CheckIn` is answered `Run` with
  the Apps of this Computer, each `Running` or `Stopped`, or `Update`, or
  `Stop`. `Run` also has the User's Computers: each one's Apps, and how to reach it.
- **The record keeps each part's words apart**: `launcher` holds what the
  Launcher said and `connect` what Connect said, `null` until it first speaks.
- **Online in Cloud is only the last thing heard.** A Computer that went to
  sleep still says it. What the Connect UI can connect to is the truth.
- **Connect asks the Launcher to check with Cloud** when Cloud refuses it, or
  answers `Update`: another Connect is to run here. Until it does, the older one
  keeps the Apps it has, as the new ones are for the new Connect. So a Computer
  that was away catches up within five minutes of coming back.

### Stop

- **A stopped Computer stays signed in.** Cloud answers `Stop` to both parts: the
  Launcher ends Connect, and asks again within a minute, so **Start** needs
  nobody at the Computer.
- **Only a stopped Computer can be removed.** Its Launcher is answered `SignOut`,
  and does nothing until someone signs in there again. That is the same
  Computer, back with no Apps.
- Nothing done from the UI deletes the Launcher's folder.

### Stop, remove and delete an App

| The User         | Cloud keeps        | The Computer keeps           |
| ---------------- | ------------------ | ---------------------------- |
| stops an App     | the App, `Stopped` | its files and its data       |
| removes an App   | nothing            | its data only, "left behind" |
| deletes its data | nothing            | nothing                      |

- **A Local App is the same**, and its files are its last good build. Its folder
  is never touched by any of these.
- **Data is deleted only by `AppData.Delete`**, never because an App is missing from
  Cloud's list. A wrong list can then never lose anyone's data.
- **An App's data is held by one program at a time.** An App may take 10 seconds
  to end. Its next start, and `AppData.Delete`, wait for that: `holdData` in the
  Connect server's `app-files` service.
- **A stopped App stays stopped** when the Computer starts without Cloud.

### Accounts

How they are kept is in [docs/agents.md](docs/agents.md). The code calls one an agent.

- **Claude runs on the Computer's own Claude Code, everything else on OpenCode**, which
  is inside the Connect server. Nobody installs or updates OpenCode.
- **Where an account's files lie is AI toolkit's to know.** Connect keeps the folder it is
  given and never looks inside, and no screen shows one.
- **Connect never reads a sign-in**, and never logs or keeps a link, a code or a key.
- **A chat gets only what Connect gives it**: our instructions and our tools, never the
  User's own settings, rules, skills or MCP servers for Claude Code or OpenCode.
- **Which model a new chat starts with is the first Favourite** of its Computer, never
  written in code.

### The Assistant

How a chat is kept and run is in [docs/assistant.md](docs/assistant.md).

- **It is a part of Connect**, not an App: it is updated with Connect, and is there
  on a Computer with no App.
- **A chat lives on one Computer and stays with the agent it began with.** Making
  another Computer primary moves nothing.
- **An agent does what the User could**, but for three things that wait for a yes: a delete,
  something to do later, and adding a Local App.
- **What is scheduled is done once**: never lost, never twice, and late rather than not at
  all.
- **An App says what is on its cards.** Connect draws them, unless the App draws its own, which
  then runs in a frame with nothing but its own tools, as an MCP App does in any chat.
- **A tool about what an App holds is that App's**, and Connect is not touched. Only a tool
  about Connect itself, such as scheduling, is Connect's own. How to add one is in
  [docs/assistant.md](docs/assistant.md#a-tool-of-connects-own).
- **Nothing is seen before it is kept.** The Connect server writes down each word of an
  agent first, then sends it.
- **The Connect UI keeps a copy of each chat**, so it opens at once and is read while
  its Computer is away. Only the Connect server changes one.

### The Connect server

One root Actor: **Starting** (meets Cloud and the Launcher) → **Connecting**
(opens the tunnel) → **Online**. A tunnel that closes goes back to
Connecting. **Outdated** is a Connect that needs a newer Launcher or Cloud, and
**Stopping** is a Connect that Cloud refused, waiting for the Launcher.

- The tunnel is the free Cloudflare one for now, behind the `Tunnel` service,
  so another kind can be swapped in later.
- **The service watches its own tunnel.** It asks for its public address once
  a minute; three misses in a row while Cloudflare answers mean the tunnel is
  dead, and it closes, so Connect opens a new one. How is in
  [docs/tunnel.md](connect/server/docs/tunnel.md).
- An address is told to Cloud only once its name is in DNS, about a minute after
  cloudflared connects. Until then the Computer says it is starting.
- The key the Connect UI will use is made fresh on every start, and only
  the Cloud service sends it. Neither it nor the sign-in token is ever in
  an Actor's data. The keys of the User's other Computers are, as `Redacted`.

## What moves together

- **Cloud is its server and its UI.** They go live together, and everyone always
  has the newest. The Cloud UI stays small: what is not signing in, accounts or
  opening the Connect UI belongs in the Connect UI.
- **A release is Connect, its server and its UI, and every official App**, all
  built from one commit. A deploy moves nobody and restarts nothing.
- **Updating Connect moves its Apps with it**, on every Computer, as they restart with
  its server anyway. An App is also updated on its own, from that App, which moves
  nothing else. A Local App is moved by neither. Cloud keeps which
  release Connect is from, and which one each App is from.
- **An App is offered only to a Connect that can run it**: one made for a newer
  Connect number waits until Connect is updated. An older App runs on every
  newer Connect.
- **An App added to a first Computer is the newest.** On another Computer it is
  the build the User already has. One that a release drops keeps running.
- **Only what changed restarts.** Each file is named by its SHA-256, so a
  Computer sees which are the same. The User reads what will restart before they press **Update**.
- **The first Computer to sign in gives the User a Connect**: the latest. Before
  that the User is on none.
- **Screens change only on Update too**, as the Connect UI is in the release. The
  page then reloads, on every device of the User's, and only if Connect itself
  changed. It downloads the new screens first, so they open at once. The old screens stay up until it does: taking them down first goes back
  in the history, which cancels the reload.
- **The Connect UI only talks to a Computer on its own release's Connect
  server.** Another one is "Waiting to update". So the two may change how they
  speak freely, and so may an App's UI and server.
- Both UIs and each App's UI are kept on the device and open offline, with
  their rows.

## What the device keeps

**Everything is under its account, in one tree**, `account/<id>/`: rows in the
storage named `connect`, and downloads by the same names. Both UIs open the same
tree, by `DEVICE` in `cloud-ui/for-connect-ui`.

```
account/<id>/
├── release                         which Connect to open       the Cloud UI
├── connect-ui/<sha256>             its screens                 the Cloud UI
├── computers, apps, news           what Cloud said             the Connect UI
├── computer/<computer>/agents      its agents                  the Connect UI
├── computer/<computer>/chats       its chats                   the Connect UI
├── …/chat/<chat>/messages          what was said in one        the Connect UI
├── computer/<computer>/…           what waits to be sent there the Connect UI
│   ├── messages-to-send            messages that wait for files
│   ├── files-to-send               their files, and whether each is there
│   ├── upload-progress             how much of each has arrived
│   └── bytes-to-send               the files, until they arrived
├── wanted-files, file/<id>         files Apps keep here        the Connect UI
└── app/<app>/
    ├── code/<sha256>               the App's screens           the Connect UI
    └── computerId/<computer>/…     the App's rows, for each Computer that runs it
```

- **Whoever is signed out leaves nothing**, however it happened: a press, on
  another tab, or a sign-in that expired. The Cloud UI deletes every account
  folder but those signed in, each time it opens and each time the accounts
  change, so a clean-up that was cut off is finished at the next visit. It never
  does before Auth has answered. One thing is Auth's to keep: after a sign-in
  expired on the web, the account's name, email and picture stay until Auth next
  answers.
- **An App that is on no Computer leaves nothing, and neither does a removed
  Computer.** The Connect UI deletes them, only once Cloud, asked anew, says the
  same as the page shows.
- **Reset Connect never touches what is an App's**: `app/`, `file/` and
  `wanted-files` stay, as some of it is only here, such as where a video was
  left. The screen promises it, so anything new an App keeps goes in one of
  those. All else directly in the account's folder is a copy that is read again,
  or was not sent yet: that is lost with a reset, files and messages alike.
- Never keep anything of a User outside this tree: nothing else would delete it.
  Voice recordings are the one exception, as the voice plugin keeps them: each has
  its account as `owner`, and the Cloud UI deletes them in the same clean-up.
  `switches` is outside it, as it is the device's and no User's: whether it is felt.

## Contracts go one way

One side asks and the other answers, so a contract is one list of calls.
Nothing is ever called the other way.

- **Everything that crosses between two parts is in a contract**, as a call.
  What cannot be one, such as how a connection is first made, is kept small
  and never changes.
- Every call may fail with `Refused` and `why`, so a new reason is never a new
  error, which would be a break. `generate` refuses a call without it.
- A choice added to an answer is a break, as an older part cannot read it. A
  choice removed is not. In what a part asks it is the other way round. To
  avoid the break, add a new call.
- A new field is always optional, even where an older part would ignore it.

## Revisions

**Whatever was built for Connect keeps working, for ever.** Nobody ever updates
an App, or runs `npx` again, because Connect changed.

- **Add, never break.** To change how a call works, add a new call and move the
  old one to `deprecated.ts` as it is. It still answers whoever was built with
  it, and whoever is built from then on cannot see it. It is never deleted.
- **The promise starts at the first production deploy.** Until then there is no
  `connect-prod` tag, every contract stays at revision 1, and may change freely.
- **Each part remembers the revision it was built with**: `REVISION`, from each
  contract it asks by. It asks each provider's `About` and compares, with
  `checkAbout`: a provider that is behind must be updated first. Never compare
  revisions anywhere else.
- **Each part answers with `<Contract>Answers`**, which holds the deprecated calls
  too, so one left unanswered fails its types.
- **The Connect number is for Apps.** It moves when either contract for Apps does.
  `connect-app build` writes it into the App.
- **Never write a `revisions.json`, `contracts.json` or `connect.json`.**
  `pnpm -F @kestack/connect-contracts generate` writes them, as in
  [its README](contracts/README.md), and CI runs `generate:check`. Never write a
  second check.
- **There is one new revision between two production deploys**, however many
  changes merge. CI moves `connect-prod` only after Connect ships to production.
- **A Connect server that needs a new Launcher call does not run on the Launchers
  already installed**, so keep the Launcher's contract as small as it can be.

## Releases

How they are kept is in [releases/README.md](releases/README.md).

- **Nothing but `latest.json` and `history.json` is ever written twice or
  deleted**, so whoever is on an old release keeps it, for as long as they like.
- **There are no versions.** A release and each file is named by its SHA-256. The
  version in a private package's `package.json` means nothing to anyone.
- **Previews and staging read what they lack from production's public address**,
  and a new account there starts on what production runs. So every preview shows
  the update a real User would get.
- **CI's `upgrade` job plays that update on a real Launcher**, from what
  production runs to what the pull request built, and fails if a todo is lost or
  something restarts that did not change.
- What an older form of a record or file says is ignored, never deleted.
- The old Connect's stack on Cloudflare was named `Connect`. Never reuse that
  name, or remove what it left, without the user.

## Apps

- **An App is official or local.** An official App is one private package, in
  `apps/connect/apps/<id>/`, named `@kestack/connect-app-<id>`, with `connect`
  in its `package.json` (`id`, `name`, `icon`, `description`). An App imports
  the Connect SDK, never another App and never a part of Connect.
- **`connect-app build` makes the three files.** Every App is built for the
  Connect number of the same commit; publishing refuses any other.
- **An official App is built as one made outside is**: from what the SDK and its
  packages publish in `dist/`, never from their source.
- **An App's data is kept** across updates and removals, in `apps/<id>/data/`,
  until the User deletes it.

### Local Apps

How they work is in [docs/apps.md](docs/apps.md#9-an-app-from-a-folder).

- **A Local App belongs to one Computer**, and to nobody else. Each has an id of
  its own, so it shares nothing with an App of the same name: not its data, its
  tab or its tools.
- **Cloud keeps what it is and where it lies; the Computer keeps the code.**
  Cloud holds its id, name, icon, description and folder. Its files, its data and
  how its builds went never leave the Computer but for the User's screens.
- **It is built only when the User asks**: once when added, then on **Reload**.
  Nothing watches the folder. One with no build that works is also tried when
  Connect starts.
- **What works keeps running** while it builds, and when a build fails.
- **A new one is a copy of the SDK's starter, in `sources/<id>/`**, made only after the
  User said yes, and linked to the SDK on the Computer.
- **After that, Connect never changes the folder's code and never installs what it
  needs.** That is for whoever writes the App. A folder that is not ready is shown with
  what is missing.
- **Connect never deletes code.** One removed from `sources/` stays listed there as
  Not added, and one from another folder leaves the list.
- **A build that fails is never tried another way.** The first way that fits is
  the one used, and its own words are the error.

## Tests

Three kinds, and each question is answered by one of them:

| Kind                                              | Answers                                           | Where                            |
| ------------------------------------------------- | ------------------------------------------------- | -------------------------------- |
| **[Scenario](scenarios/README.md)**               | Do the things people do work, for real?           | `scenarios/`, by the Workbench   |
| **[Flow](../../foundation/kabuki/docs/flows.md)** | Does what a person does in one app work?          | that Actor's `flows/`, in Chrome |
| **Spec**                                          | Does a rule hold, in every combination and order? | `tests/`, beside what it tests   |

A Flow is also for watching, at a speed, in DevTools. Each app has its own, and they
are in groups by where a person is.

Before you write one, take the first that fits:

1. It is already proven: write nothing.
2. It needs real files, downloads, storage, processes or versions: a Scenario.
3. It is something a person does or sees in one app, a failure included: a Flow.
4. It has too many combinations or orders to walk through: a Spec.

- **A new test counts once you broke the code on purpose and saw it fail.**
- **The Scenarios are being written again**, one part after another. Cloud has its own.
- **Play the Scenarios before each push** that changes Connect. CI never plays
  them; it runs the Specs and the Flows.
- **Every screen gets its Flows with its redesign**, as the
  [kabuki-guidelines](../../.claude/skills/kabuki-guidelines/SKILL.md#a-new-screen)
  say.
- **What old and new parts may ask each other** is one table of Specs in
  `contracts/`. What an update does to a real Computer is the next one.
- **An Actor's logic** is a Spec only for what no Flow shows: `Story.explore`
  for every order of events, and the States a person never sees.
- **A Service with a `fake/`**: `tests/contract.test.ts`, the same checks run
  on the real Service and on the Fake. A Fake that disagrees with its real
  Service is fixed, with the check that shows it. One whose real Service can’t run
  in a test, as reloading the page can't, has none.
- **An answer that guards something**, such as `Setup.Get`'s key: a test in its
  `src/rpc/for-<part>/tests/`.
- **A new version of the website** is a Scenario: it needs two real builds.
- **An update** of Connect is played by the Launcher's `src/tests/upgrade.test.ts`, in CI. It
  becomes a Scenario once there are old releases to update from.
- **Cloud** is not Kabuki. `src/db/tests/` checks that its table is safe to
  ship; its services have plain tests beside them.

## Try it

To see one app's screens, start `connect/cloud-ui`, `connect/connect-ui`,
`connect/todos` or `connect/library` the `fake` way: it needs nothing else, and
DevTools has its Flows. For all of Connect, run it as the
[workbench skill](../../.claude/skills/workbench/SKILL.md) says:

1. Start `auth` the `fake` way, then `connect/cloud-server`, `connect/cloud-ui` the
   `real` way and `connect/launcher`. The Launcher downloads and runs the Connect server, so
   that has no app of its own. Each start of `connect/launcher` adds a Launcher,
   which is one more Computer.
2. In your browser, sign in as `agent`, never as Ada or Ben: those are the
   user's. Open
   `<auth's address>/api/auth/fake/sign-in?as=agent&return_to=<the UI's address>`.
   It does what **Continue with Google** does, with no clicks.
3. Your Launcher's log ends with `To sign in, open …/device?code=…`. Open that
   address in the same browser, see that it says you are the agent, and press
   **Approve**. The log then says `Signed in as agent@kestack.test`, and
   `Connect is Online`.
4. Go back to the UI's address. A first Computer opens Connect by itself; for
   another, press the title **Connect**, then **Check for updates**.
   Under the Computer, press **Add**, then Todos. Its tile is there at once, and its
   tab shows the App about a second later.

To try a Local App, ask the Assistant to make one. It needs a `connect-app` command in
your terminal, which until the SDK is on npm is a link to
[its file](connect/sdk/bin/connect-app.mjs) in this repo, and the SDK's `dist/`, which
`connect/cloud-server` builds. With no agent, play the Scenario `make-an-app`, which
writes one as an agent would.

After a change, start again what builds it. Search for where a text comes from
first: some of what the UI shows is said by the Connect server.

| Changed            | Start again                                    |
| ------------------ | ---------------------------------------------- |
| the Cloud UI       | `connect/cloud-ui`                             |
| Cloud              | `connect/cloud-server`                         |
| the Launcher       | your Launcher, by its name                     |
| Connect, or an App | `connect/cloud-server`, which offers a release |

After the last one, press the title **Connect** in the UI and **Check for
updates**. Connect is updated right there, and an App from its own tab or tile.

- Every Computer has this Mac's name, so they look alike. One whose Launcher was
  deleted stays in the list as "Can’t reach it". Both are normal, and so are
  the browser log's failed WebSockets to it, one every 5 seconds.
- After `connect/cloud-server` starts again, the browser's log holds a few `502` and
  `503` from while it was away.
- The browser is a Kabuki Session only while it shows the UI, not Auth's pages.
- The Launcher and its Connect server are Kabuki Sessions too, such as
  `launcher.launcher-2.connect.main.monorepo` and
  `connect-server.launcher-2.connect.main.monorepo`: `workbench_apps` lists
  them under the Launcher, and `kabuki_look` reads them. Both come once
  the sign-in is approved.
- Delete your Launcher when you are done: it keeps its Computer in a folder of
  its own.

## Never without the user

- Break a contract, or delete a deprecated call.
- Change how releases or revisions are worked out, compared or approved, or anything in
  `.github/`.
- Deploy to production, approve a deploy, or act as the user's admin account.

## Addresses

The table and the rules are in [docs/addresses.md](docs/addresses.md).

- **A new place gets its address** in `address.ts` and its row in that table.
- **Never touch the history anywhere but in the `Address` Service.**

## Not now

Community Apps, Local Apps on more than one Computer,
versions of an App's saved data, and an App drawing its own UI in a chat.
