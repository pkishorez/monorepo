# Apps in Connect

An App is something the User adds to Connect, such as Todos. This page tells
its story from one end to the other: what an App is, how it is made, how it
is published, how the User chooses it, how it runs on a Computer, and how it
is shown. What is not done yet is gathered at the end. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules in [AGENTS.md](../AGENTS.md#apps).

## 1. What an App is

One version of an App is three files, kept in Cloud's R2 bucket under
`apps/<id>/<version>/`:

| File         | What it is                                                                                          | Who reads it         |
| ------------ | --------------------------------------------------------------------------------------------------- | -------------------- |
| `app.json`   | The manifest: `id`, `name`, `icon`, `description`, `version`, `needs`, and the sha256 of each file. | everyone             |
| `server.mjs` | The App server: one Node 24 program, every dependency inside it.                                    | the Connect server   |
| `ui.mjs`     | The App UI: one ES module, its styles and fonts inside it.                                          | the Cloud UI's frame |

A version is written once and never changed. Cloud serves each file at
`<cloud>/apps/<id>/<version>/<file>`, open to every origin and cached for
ever. `needs` says which version of each Connect contract the App was built
with. Each Cloud contract that carries `app.json`, `cloud-server/for-connect-server`
and `cloud-server/for-cloud-ui`, holds its own copy of its shape. An id is lowercase
letters, digits and dashes, and a version is numbers between dots, so neither
can be `data`, `.` or `..` and leave its folder. Cloud, the publish plan, the
SDK's build and the Connect server each refuse any other.

## 2. How an App is made

Every App is a private package in `apps/connect/apps/<id>/`, named
`@kestack/connect-app-<id>`, built only on the
[Connect SDK](../connect/sdk/README.md). There are two:
[Todos](../apps/todos/README.md), the smallest one, and
[Library](../apps/library/README.md), with files and long work.

- **The App server** is `defineAppServer({ contract, table, handlers, files })`:
  the App's own RPC contract, one std-toolkit table, the handlers, and which
  files in its data folder the App UI may read. Run on Node, it keeps its table
  in SQLite in its data folder. Long work, such as a download, is owned by an
  Actor in the server; plain request and answer needs none.
- **The App UI** is `defineAppUi({ contract, app })`: the component to draw,
  given a Layer to reach its server on every Computer, with its rows and files
  kept on the device.
- **`connect-app build`** writes the three files into `dist/`. It writes
  `needs` from the two contracts the SDK carries,
  `connect-server/for-app-server` and `cloud-ui/for-app-ui`, so nobody
  writes it by hand.

The SDK is published to npm with every other package when **Deploy to
production** merges, on its own `0.0.x` version. Its tarball carries the two
contracts inside it, as `dist/connect/contracts/`, as Connect's contracts
package is private.

## 3. How an App is published

An App's version is its `package.json`'s, moved by a changeset. Cloud's deploy
publishes every App, through [`cloud/server/src/services/releases/publish/`](../cloud/server/src/services/releases/publish/):

1. Each `@kestack/connect-app-*` package is built, and its `dist/` must say
   the version its `package.json` says, with files matching their sha256.
2. `publishingPlan` decides, for each, from what R2 holds:
   - a version already there is **skipped**, with a warning if it was built
     again with other files;
   - a version not higher than the latest there is **refused**;
   - a version whose `needs` the latest Connect's `provides` do not fit, by
     `checkNeeds`, is **refused**, in the words of `needsMessage`.
3. If any App is refused, nothing is published. Otherwise each new version
   is uploaded, `app.json` last, so a version half uploaded is never listed.

The deploy is the Alchemy Action `PublishBuilt` in
[`cloud/server/alchemy.run.ts`](../cloud/server/alchemy.run.ts), so it runs on the same
Stages as Cloud and no other.

On your own machine an App changes many times between two versions. There,
`publishLocally` numbers each build that differs from the last: `0.0.1`,
`0.0.1.1`, `0.0.1.2`. Every one is a version of its own, so a changed App
shows its Update as a released one does.

## 4. How the User chooses

Cloud keeps two things, and every Computer follows them:

- **For the User**: the version of Connect, and of each App they added. `Update`
  moves them all to the latest, and `UpdateApp` moves one App alone; nothing
  moves before that. `RemoveApp` takes an App off the list and off every Computer.
- **For each Computer**: its Apps, each `Running` or `Stopped`. `SetApp` changes
  one of them on one Computer.

A change goes to Cloud first. The Computer's Connect server hears it at its next
check with Cloud, or at once when the Cloud UI tells it to `CheckWithCloud`, as
it does after each change. It checks in and is answered the whole list. A
Computer that is offline hears it when it is back.

## 5. How an App runs on a Computer

The Connect server's `CheckIn` is answered with this Computer's Apps, each with
its state, its `needs`, and where to download its `app.json` and `server.mjs`,
each with its sha256. Its Apps Actor keeps one App Actor for each that is
`Running`. A `Stopped` one has none: its files and its data stay as they are.

```
<Launcher's folder>/users/<account ID>/apps/<id>/
├── <version>/        app.json and server.mjs, one folder per version
└── data/             the App's data, kept across updates and removals
```

- **There is no Connect database.** The folder is the record: at start, the
  Apps Actor reads `apps/` to find what is installed and what data is left
  behind, and `apps.json` for the last list Cloud answered, so Apps run, and
  stopped ones stay stopped, before Cloud is reached.
- **Download**: `server.mjs` and `app.json` are each saved to a `.part` file,
  checked against their sha256, then renamed.
- **Start**: the Connect server starts the App server through cli-platform's
  `Processes`, with only `CONNECT_URL` and `APP_PASS`. The pass is for that
  App and that start, never the Computer's key.
- **Setup**: the App server subscribes to `Setup` on
  `connect-server/for-app-server` and gets `{ port, key, dataFolder }`. The key
  is new at every start, and stays the same until the App stops.
  A crash is told with `Report({ why })`.
- **Forwarding**: `<Computer>/apps/<id>/*` is forwarded to the App's port with
  the prefix taken off, plain HTTP and WebSocket alike. An unknown id is
  answered 404, an App that is down 502.
- **Status**: the Cloud UI subscribes to `Apps` on
  `connect-server/for-cloud-ui`: each App is `Downloading`, `Starting`,
  `Running` with its key, `Updating` to a version with its key, `Crashed` or
  `Outdated` with why, or `Stopped`. Data left behind is listed beside, and
  `DeleteData` removes it.
- **Update**: the new version downloads while the old one runs, then starts.
  An old version's folder is deleted once it is no longer wanted; `data/`
  stays. The new version starts only once the old program has ended, as both
  use the same data.

## 6. How an App is shown

The Cloud UI has a **Computers** tab, with the User's Computers and Apps on one
page, and a tab for each App on their list. Its rules are in
[DESIGN.md](../cloud/ui/DESIGN.md).

- **An App has one frame**, for every Computer that runs it. The App shows the
  rows of all of them, or of the one chosen in the list at its top left. Its
  frame is sandboxed with only `allow-scripts` and `allow-forms`, and runs the
  version of the App the User chose, in the Cloud UI's theme.
- **An App opened once keeps running** behind the other tabs, until the page
  closes.
- **The App UI asks the Cloud UI** over a `MessageChannel`, by
  `cloud-ui/for-app-ui`: which `Computers` run it, with the address and key of
  each one that can be reached; its rows, in a store of its own; the files it
  keeps on the device; the edges of the screen; a haptic; and `FullScreen`,
  which hides a phone's tabs for as long as it is open, and ends when the
  person presses Back or another tab is shown. It then talks to its
  servers directly, at `<address>/apps/<id>/`.
- **What is kept on the device** is kept by the Cloud UI, as a sandboxed frame
  has no storage: the Cloud UI itself, each App's `ui.mjs`, one IndexedDB
  database per account and App for its rows, and the files the User chose to
  keep, until the App forgets one or leaves the User's list. So Connect opens, and its Apps show what they know, with nothing
  reachable. Nothing can be changed on a Computer that is away.

In the Cloud UI's fake world, each Computer is a Kabuki Machine running its
own Launcher and Connect server, and each App server runs in the page on the
fake net.

## Known gaps

What is left out or done another way than planned, by part. Each is a choice
made on purpose, to come back to.

### The Connect SDK and Todos

- **Logging is `Effect.log` to stdout.** Nothing collects an App's log; the
  Connect server sees only what `Report` sends when the App crashes.
- **An App needs a table.** `defineAppServer` takes one std-toolkit table; an
  App with no data still names one.
- **One key per start.** `Setup` is a subscription, but the App server serves
  with the first `Setup` it is sent and ignores any later one. Changing a key
  while an App runs means handling a second `Setup` in the SDK; `Setup` stays a
  subscription so that can come without changing the contract.
- **The SDK's build checks the id and version with its own patterns.** The SDK
  packs only the two contracts for Apps, not Cloud's, so it cannot read
  Cloud's copy; the patterns are the same.
- **A call in flight when the address or key changes fails.** Subscriptions
  kept with `keepSubscribed` start again from where they were; a mutation
  fails and replica-toolkit rolls it back.
- **`HANDSHAKE` has no version.** It is fixed as `connect/for-app-ui`; a new
  handshake needs a new tag.
- **The npm package rewrites two imports.** `scripts/pack.ts` copies the two
  contracts' built files into `dist/connect/contracts/` and rewrites their
  specifiers in `dist/connect/index.js` and `.d.ts`, failing the build if
  either is missing.
- **`ui.mjs` carries its styles in the script.** The CSS goes into a
  `<style>` the script adds, and every font is inlined, so `ui.mjs` is about
  1.8 MB.
- **The build is checked by building the Apps.** The SDK's tests check the
  manifest and `needs`, not `buildApp` itself.
- **The rows of a Computer that no longer runs an App stay on the device.**
  They are not shown; nothing deletes them.
- **A Collection's `.group(…)` does not open a Computer never read before**,
  though replica-toolkit's docs say so. `Computers.readEach` reads each one.
- **An App has no `dev:fake` of its own.** Its Scenes run in its tests; to look
  at it, open it in the Cloud UI's fake world or in Connect.

### Cloud and publishing

- **Cloud runs only on this machine**, so Apps are published only to the
  `local` Stage, when `pnpm dev` deploys it. There is no CI deploy of Cloud
  yet to publish from; when there is, `PublishBuilt` comes with it.
- **Every deploy publishes as this machine does.** `PublishBuilt` always calls
  `publishLocally`, which gives each changed build a version number of its own.
  Before the first deploy of another Stage, it must choose by Stage: `publish`,
  which keeps the version `package.json` says, everywhere but `local`.
- **`PublishBuilt` runs when a build changes.** It is an Alchemy Action whose
  input is each App's id, version and hash. A bucket emptied by hand is
  filled again only with `alchemy dev --force` or a changed build.
- **Every App is built before the plan.** Cloud's `build` builds each
  `@kestack/connect-app-*`, published or not.
- **A version built again with other files is skipped, with a warning.** It
  is not refused: a build that is not byte for byte the same would then stop
  every deploy.
- **One refused App stops every App.** Nothing is published until all fit.
- **`provides` is the Connect built in the same deploy**, the first in
  `dist/releases.json`, which is the latest.
- **Every contract is still at its first version.** Production has never
  answered `/contracts.json`, so `generate` folds the new calls into `1.0`.
- **The catalog reads every manifest on each ask.** A manifest never changes,
  so a cache would be safe; it waits until there are enough Apps to matter.
- **A manifest the catalog cannot read is left out with a warning**, as is
  one kept under another App's or version's name.
- **An App whose version is no longer in the bucket is left out of the answer
  to `CheckIn`**, so its Computer stops it and keeps its data. A version is
  never removed, so it only happens by hand.
- **A version is numbers between dots, and a missing number counts as 0.**
  `1.0` and `1.0.0` are the same version; no version can say `beta`.

### The Connect server

- **A download stopped half way leaves an empty version folder.** The
  `.part` file is removed, but the folder is deleted only at the next start,
  as is a version folder that could not be deleted.
- **There is no going back after an update.** A new version that keeps
  crashing stays Crashed until Cloud names another.
- **Updating and Outdated are not States of the App.** An App that fits no
  `needs` gets no App Actor, and the Apps Actor says it is Outdated. Updating
  is Running while the new version downloads beside it.
- **The Apps folder is read once, at start.** A folder made by hand meanwhile
  is not seen until the next start; one that cannot be read counts as empty,
  with a warning.
- **`for-app-server` is reachable through the tunnel.** It shares the port of
  the Cloud UI's calls, so anyone with the address can ask it. Only a pass
  made by this run of Connect, for a start now running, is answered.
- **A free port can be taken before the App listens.** The App then ends, and
  is started again on a new port.
- **Running means the App server subscribed to `Setup`, not that it
  listens.** A request in the moment between is answered 502; the App UI
  connects again.
- **Only HTTP/1.1 is forwarded.** Bytes a client sends after the upgrade
  request but before the answer are lost, as Effect does not give them; no
  WebSocket client sends any.
- **On the fake net, Apps are reached message by message.** Compression is
  undone, several `set-cookie` headers arrive joined, and of a WebSocket's
  headers only the subprotocols cross. The real and the fake pass one
  contract test.
- **The Launcher keeps a Fake of its own for Connect.** Both start programs
  through cli-platform's `Processes`, but the Cloud UI's Scenes press the
  Launcher's `connect-process` controls.
- **The Apps subscription sends the whole list on every change.** Only a
  list equal to the last one is held back.
- **The handlers' tests are in `src/tests/`, not beside each group.** They
  share one Connect on the fake net.

### The Cloud UI

- **A new Computer, or a renamed one, shows after Reload** when every other
  Computer is connected, as nothing then reads Cloud again.
- **There is no limit on how many Apps stay open.** A phone short of memory may
  need one.
- **An address changes when a tunnel is opened again**, so a Computer is away
  until Cloud is read again, a few seconds later. A fixed address each would
  end that.
- **A refused change is a line on the page, not a Toast**, as an Actor has no
  way to raise one.
- **Changes are sent one at a time, in the order they were made**, so two quick
  presses end as the last one says.
- **The three file names are written in three parts.** The SDK's `./contract`
  names them for the build and the Cloud UI; Cloud's catalog and the
  Connect server's `AppFiles` name them again, as neither depends on the SDK.
- **The Scenes test stubs `matchMedia`, `getAnimations` and `scrollIntoView`**,
  which jsdom lacks. jsdom never loads a `srcdoc` frame, so the AppFrames
  contract test sends its `load` itself.

### The fake world

- **The fake catalog is a Fake in `world.ts`.** `published` packs Todos, and
  Notes, the same App under another name, with placeholder files; it cannot
  fail or hold an answer.
- **An App's data lasts one start.** Each start of Todos binds a new `Memory`
  table.
- **Every Computer of the world exists from the start**, as a Machine made
  with the world, its Launcher installed and signed out.
- **Each Computer's `signIn` Fake also holds a browser's Accounts**, which
  nothing on that Computer reads.
