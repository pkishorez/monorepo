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

Cloud introduces the Connect server and the Cloud UI, which then talk
directly. The Launcher downloads the Connect server and keeps it running. Apps
run on both. How an App is made, published, run and shown is the story in
[docs/apps.md](docs/apps.md).

```
contracts/src/     everything one part may ask another, one folder for each pair
├── cloud-server/
│   ├── for-launcher          (never breaks)
│   ├── for-connect-server
│   └── for-cloud-ui
├── launcher/
│   └── for-connect-server    (never breaks)
├── connect-server/
│   ├── for-cloud-ui
│   └── for-app-server
└── cloud-ui/
    └── for-app-ui
contracts/about/   the one call they all share, which never changes
contracts/compatibility/  says whether two parts still fit
contracts/generate/  works out each contract's versions, and checks them
cloud/             the website; its two halves always go live together
├── server/        on Cloudflare: introduces everyone, keeps the User's choices and every App
└── ui/            what the User sees, Apps included; its rules are in DESIGN.md
launcher/          the CLI from npm: signs in, keeps the Connect server up to date
connect/           what runs on each Computer
├── server/        downloaded by the Launcher; runs the Apps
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
- **The names are fixed**: `cloud-server`, `launcher`, `connect-server`,
  `cloud-ui`, `app-server`, `app-ui`, `connect-sdk`. Never "the Server" or "the UI" alone,
  as each could be two things.
- `contracts/src/<who answers>/for-<who asks>/`. Each contract is for exactly
  those two, and holds its `contract.ts` and its `versions.json`.
- An app's own contract stays in the app: nobody else may ask its server.

### Inside a part

```
rpc/for-<part>/     I answer my contract for this part
services/<part>/    I ask this part
```

Each sits as deep as its users allow, as in
[docs/folders.md](../../docs/folders.md): the Launcher's `rpc/` is in
`src/launcher/`, and Cloud's in `src/api/`.

- The Launcher, the Connect server and the Cloud UI are Kabuki apps, and so is
  every app's UI, so each of their services has a `contract/` and a `real/`.
  A second implementation that also runs in a page sits beside them, as the
  Connect server's `tunnel/local/`.
  Only `real/`, `rpc/` and a service's `contract/` import a contract.
- **Only the Cloud UI has a fake world, and it runs the other parts for
  real.** Its `src/world.ts` runs the real Cloud, the Launcher and the Connect
  server in the page, over rpc-toolkit's fake `net`, so their services need
  no `fake/`. What is faked is only what a computer gives: the sign-in,
  cli-platform's folder, downloads and processes, the network, and the Launcher's
  `connect-process`, which starts the Connect server in the page.
  Each Computer of the world is a Kabuki Machine, and runs each App's server
  in the page.
- So each part keeps its program free of Node: `runLauncher` and `runServer`
  take what Node gives from `main.ts`, and each package's `src/index.ts`
  is the door the Cloud UI's world imports.
- Cloud is not Kabuki. An App's server that runs long work, such as a download,
  a transcription or an agent's session, runs it on Kabuki, as Library does.
  One that only answers calls, such as Todos, does not need it.

## Who may ask whom

| Contract                          | Answers            | Asks               |
| --------------------------------- | ------------------ | ------------------ |
| `cloud-server/for-launcher`       | Cloud              | the Launcher       |
| `cloud-server/for-connect-server` | Cloud              | the Connect server |
| `cloud-server/for-cloud-ui`       | Cloud              | the Cloud UI       |
| `launcher/for-connect-server`     | the Launcher       | the Connect server |
| `connect-server/for-cloud-ui`     | the Connect server | the Cloud UI       |
| `connect-server/for-app-server`   | the Connect server | every App server   |
| `cloud-ui/for-app-ui`             | the Cloud UI       | every App UI       |

- An App asks only through the Connect SDK, which carries those last two
  contracts inside it. The SDK is the guest, not the App.
- Only those two may import a contract. Monoverse refuses anyone else, from the
  guest lists in [contracts/monoverse.json](contracts/monoverse.json). A new
  contract gets its guest list with it: one without a list is open to everyone.
- A contract imports nothing of Connect. Two contracts may repeat a shape:
  sharing it would tie their versions together.
- An app never imports another.

## What each contract holds

**Every contract holds `About`**: the name and the description of the part that
answers, and `version`, the version of that contract. Every part answers it and
asks it, so every connection is already there to build on.

**`About` never changes**, not even in a major or by an optional field. It is
how a very old part and a very new one find out that they do not fit. It is
written once, in `contracts/about/`, and `generate` refuses any change to it.

These calls are built:

| Contract                          | Calls                                  |
| --------------------------------- | -------------------------------------- |
| `cloud-server/for-launcher`       | `CheckIn`                              |
| `cloud-server/for-connect-server` | `CheckIn`                              |
| `cloud-server/for-cloud-ui`       | below                                  |
| `launcher/for-connect-server`     | `GetSetup`, `CheckWithCloud`           |
| `connect-server/for-cloud-ui`     | `Apps`, `CheckWithCloud`, `DeleteData` |
| `connect-server/for-app-server`   | `Setup`, `Report`                      |
| `cloud-ui/for-app-ui`             | below                                  |

`cloud-server/for-cloud-ui` has two reads, `Computers` and `Releases`, and one
call for each button: `AddApp`, `RemoveApp`, `SetApp`, `Update`,
`UpdateApp`, `StartComputer`, `StopComputer` and `RemoveComputer`. No `Pass` call is needed:
the Cloud UI gets an App's address and key from the Computer's `Apps`, and gives
them to the App UI in `Computers`.

`cloud-ui/for-app-ui` is what the Cloud UI does for an App, whose frame can do
none of it: `Computers`, the ones that run it and how to reach each; `Replica.*`,
its rows on this device; `KeptFiles`, `KeepFile`, `ForgetFile` and
`OpenKeptFile`, its files on this device; `FullScreen`, `SafeArea` and
`PlayHaptic`. An App names a file by its Computer and path, never by an address.

- **Cloud holds what should run; the Connect server makes it so.** Every change
  goes to Cloud first, then the Computer is told to `CheckWithCloud`. A Connect
  server has no call that adds, stops or removes an App, so there is one source
  of truth. A Computer that is offline takes the change up when it is back.
- **One version of each App per User**, never per Computer: an App's screen may
  show several Computers at once.
- **Nobody keeps a line open to Cloud.** The Launcher checks in when it starts,
  once an hour, when its problem changes, and when Connect tells it to. The
  Connect server checks in when what it says changes, once an hour, and when
  the Cloud UI tells it to.
- **`CheckWithCloud` is safe to call any number of times.** It names nothing:
  whoever is told always asks Cloud what to do. The Cloud UI tells each
  Computer's Connect server after a change; a Connect server tells its
  Launcher. Each part asks Cloud only about itself.
- **Connect never reads an App's calls.** The Connect server forwards
  `/apps/<id>/*` to that App server's port as bytes, its prefix taken off.
  The App's UI and server talk in their own way, large files included.
- **The Computer's key never reaches an App.** An App server gets a pass for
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
  back in `GetSetup` and gets the Computer's ID, the sign-in token, Cloud's
  address and the environment. The Launcher's port is open to the whole
  Computer, so it answers `GetSetup` only with the key.
- **It starts the last Connect it installed at once**, then asks Cloud which one
  to run. So Connect comes up without Cloud, or when a newer one does not
  download.
- **A new sign-in starts Connect anew.** A person signs in from a terminal, and
  the Launcher in the background notices within seconds.
- **A Worker tries once, and says how it went in a Message**, a crash included.
  The Launcher decides when to try again.
- **A Launcher too old for the Connect chosen keeps the old one running**, and
  says how to update.
- **Connect never outlives the Launcher.** The system ends both together, on
  macOS and on Linux, even when the Launcher crashes.

## Who speaks for the Computer

**Connect speaks for the Computer. The Launcher speaks only when Connect
can't.** Both write the same record in Cloud, found by the Computer's ID.

- **The Launcher makes the Computer's ID**, once, in its folder, and keeps it
  for good: a Computer that signs in again is the same Computer.
- **The Launcher tells only its problem**: a Connect that does not download, does
  not stay up, or needs a newer Launcher. `CheckIn` sends it, or none, and
  Cloud answers `Run` with the Connect to run, or `Stop`.
- **Connect tells the rest**: its version, and whether it is `Online`, with its
  address and key, or `Offline`, with why. Its `CheckIn` is answered `Run` with
  the Apps of this Computer, each `Running` or `Stopped`, or `Stop`.
- **The record keeps each part's words apart**: `launcher` holds what the
  Launcher said and `connect` what Connect said, `null` until it first speaks.
- **Online in Cloud is only the last thing heard.** A Computer that went to
  sleep still says it. What the Cloud UI can connect to is the truth.
- **Connect asks the Launcher to check with Cloud** when Cloud refuses it, or
  when Cloud is too new for it.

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

- **Data is deleted only by `DeleteData`**, never because an App is missing from
  Cloud's list. A wrong list can then never lose anyone's data.
- **An App's data is held by one program at a time.** An App may take 10 seconds
  to end. Its next start, and `DeleteData`, wait for that: `holdData` in the
  Connect server's `app-files` service.
- **A stopped App stays stopped** when the Computer starts without Cloud.

### The Connect server

One root Actor: **Starting** (meets Cloud and the Launcher) → **Connecting**
(opens the tunnel) → **Online**. A tunnel that closes goes back to
Connecting. **Outdated** is a Connect too old for Cloud or the Launcher, and
**Stopping** is a Connect that Cloud refused, waiting for the Launcher.

- The tunnel is the free Cloudflare one for now, behind the `Tunnel` service,
  so another kind can be swapped in later.
- **The service watches its own tunnel.** It asks for its public address once
  a minute; three misses in a row while Cloudflare answers mean the tunnel is
  dead, and it closes, so Connect opens a new one. How is in
  [docs/tunnel.md](connect/server/docs/tunnel.md).
- An address is told to Cloud as soon as cloudflared says it is connected. A
  new one is not in DNS for a few seconds, so the Cloud UI keeps trying.
- The key the Cloud UI will use is made fresh on every start, and only
  the Cloud service sends it. Neither it nor the sign-in token is ever in
  an Actor's data.

## The two contracts to keep stable

**Cloud's contract for the Launcher, and the Launcher's contract for the
Connect server.** A break in either makes every User install the Launcher again
by hand, on every Computer.

- Keep both as small as they can be. Anything that can live in the Connect
  server does.
- Adding to them is not free either: a Connect server that needs a new Launcher
  call will not run on the Launchers already installed.
- Prefer a new call to changing one. Never break either without the user.

## What moves together

- **Cloud is its server and its UI.** They go live together, and everyone always
  has the newest. Neither has a version to choose.
- **Connect is one version: its server.** The User chooses it in the Cloud UI,
  Cloud keeps the choice, and each Computer runs that version. It has no UI of
  its own, so the Cloud UI also meets older Connect servers.
- **An app is one version: its UI and its server.** It works the same way.
- **The User updates both from Connect's own screens.** Updating one half
  always updates the other.
- **An app's UI never talks to another version of its server.** A Computer that has
  not caught up cannot be used in that app until it has.
- So an app's UI and server may change how they speak to each other freely.
- The Cloud UI is kept on the device and opens offline, and so is the UI of each
  App opened there, with its rows.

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

## Versions and releases

**Only a contract has a version that says who can talk.** Cloud, the Launcher,
Connect and an app have none here: the version in a `package.json` is only a
label for a download.

- **Each contract has its own**, in the `versions.json` beside it. A break in
  `cloud-server/for-launcher` changes nothing for the Connect server or the Cloud UI.
- **A break is a major, an addition a minor.** Nothing else moves it, so there
  is no patch: what else changed in the code is not known, and stops nobody
  from talking.
- Two parts fit when the major is the same, and the minor that answers is the
  same or newer.
- **Each part remembers the versions it was built with**: `VERSION`, from each
  contract it asks by. When it starts it asks each provider's `About` and
  compares, with `checkAbout` from `contracts/compatibility/`. Never compare
  versions anywhere else.
- **A break does not travel down.** When Cloud breaks its promise to the Connect
  server, Connect must be updated. Apps are not touched, unless Connect breaks
  its own promise to them.
- **Behind by a minor, a part keeps working**, and says an update is available.
  **Behind by a major, it stops**, and says an update is needed. Nobody carries
  the code for two majors.
- So add a new call and leave the old one. Remove the old one later, once
  nobody needs it: that removal is the major.
- An app's own contract has no version: its two halves always ship together.
- **Never write a `versions.json`.** `pnpm -F @kestack/connect-contracts generate`
  writes all of it, as in [its README](contracts/README.md).
- **`date` is when a version reached production, in UTC.** It is `null` until then.
  The deploy sets it, and `generate` copies it from production after that.
- **A `versions.json` is production's history and at most one new entry**,
  newest first.
  However many changes merge between two deploys, they are one new version. It
  is never counted from a preview, staging or `main`.
- **Cloud publishes `/contracts.json`**: every contract as it is, with its
  versions. It is made when Cloud is built and is never in Git. A preview
  publishes its own, which is only a proposal.
- **CI generates every `versions.json` again** and fails when one differs in
  anything but `date`.
  Production's address is in `contracts/generate/production.ts`, and
  `CONNECT_PRODUCTION_URL` names another.
- **If production does not answer, the check fails**, unless every contract is
  still at its first version.
- All of this lives in `contracts/generate/`. Never write a second version
  check.

To build with the first production deploy:

- The same check runs again just before it, then `generate`, so that what is
  live keeps its date, and then the build, which dates what is new.
- A major runs freely in previews, and reaches production only once the user
  approves it on GitHub.
- The old Connect's stack on Cloudflare was named `Connect`. Never reuse that
  name, or remove what it left, without the user.

## Apps

- **Only official Apps, for now**: one private package each, in
  `apps/connect/apps/<id>/`, named `@kestack/connect-app-<id>`, with `connect`
  in its `package.json` (`id`, `name`, `icon`, `description`). An App imports
  the Connect SDK, never another App and never a part of Connect.
- **`connect-app build` makes the three files**, and writes `needs` from the
  versions of the contracts the SDK carries. Nobody writes `needs` by hand.
- **An App's version is its `package.json`'s**, moved by a changeset like any
  package. A version is published once and never changed, so a change to an
  App needs a changeset.
- **Cloud's deploy publishes every App**, through `src/services/releases/publish/`: a
  version already in R2 is skipped, one not higher than the latest is
  refused, and so is one whose `needs` the latest Connect's `provides` do not
  fit. A refusal publishes nothing.
- **Fit is between contracts, not packages.** An App fits a Connect when each
  contract in its `needs` is compatible with that Connect's `provides`, by
  `checkNeeds`. The SDK's own version says nothing about it.
- **An App's data is kept** across updates and removals, in
  `apps/<id>/data/` beside its versions, until the User deletes it.

## Tests

Connect is tested with Kabuki's tools. The Cloud UI drives everything: its
Scenes play the whole of Connect, every part real but the computer around it.

- **An Actor's logic**: `tests/logic.test.ts` beside it, with `Story`. A few
  Stories for the paths that matter, `check` for what always holds, and
  `explore` for the order of events.
- **What a person sees, end to end**: the Cloud UI's Scene tree, which its
  `src/tests/scenes.test.tsx` plays. The Launcher and the Connect server have
  no Scenes of their own.
- **A Service with a `fake/`**: `tests/contract.test.ts`, the same checks run
  on the real Service and on the Fake. A Fake that disagrees with its real
  Service is fixed, with the check that shows it.
- **An answer that guards something**, such as `GetSetup`'s key: a test in its
  `src/rpc/for-<part>/tests/`.
- **Cloud** is not Kabuki. `src/db/tests/` checks that its table is safe to
  ship; its services have plain tests beside them.

## Try it

Run it as the [workbench skill](../../.claude/skills/workbench/SKILL.md) says.

1. Start `auth` the `fake` way, then `connect/cloud-server`, `connect/cloud-ui` and
   `connect/launcher`. The Launcher downloads and runs the Connect server, so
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
4. Go back to the UI's address and press **Reload**: the Computer is there.
   Under **Apps**, add Todos, open it and turn on the Computer's switch. The
   switch says **Running** in about a second, and its tab shows the App.

After a change, start again what builds it. Search for where a text comes from
first: some of what the UI shows is said by the Connect server.

| Changed               | Start again                                                                       |
| --------------------- | --------------------------------------------------------------------------------- |
| the Cloud UI          | `connect/cloud-ui`                                                                |
| Cloud                 | `connect/cloud-server`                                                            |
| the Launcher          | your Launcher, by its name                                                        |
| the Connect server    | `connect/cloud-server`, then your Launcher: it downloads it                       |
| an App, such as Todos | `connect/cloud-server`: it is a new version. Press **Update** beside it in the UI |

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

- Ship a change that breaks a contract.
- Change how versions are worked out, compared or approved, or anything in
  `.github/`.
- Deploy to production, approve a deploy, or act as the user's admin account.

## Not now

Chat, and versions of an app's saved data.
