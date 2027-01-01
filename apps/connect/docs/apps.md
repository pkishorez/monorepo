# Apps in Connect

An App is something the User adds to a Computer, such as Todos. This page tells
its story from one end to the other: what an App is, how it is made, how it is
released, how the User chooses it, how it runs on a Computer, how it is shown,
and how one is built from a folder instead. What is not done yet is gathered at the end. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules in [AGENTS.md](../AGENTS.md#apps).

## 1. What an App is

Three files, which its build makes:

| File         | What it is                                                                                                             | Who reads it           |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `app.json`   | `id`, `name`, `icon`, `description`, and `connect`, the Connect number it is built for.                                | publishing a release   |
| `server.mjs` | The App server: one Node 24 program, every dependency inside it, and the page its cards are drawn in, when it has one. | the Connect server     |
| `ui.mjs`     | The App UI: one ES module, its styles and fonts inside it.                                                             | the Connect UI's frame |

An App has no version. An id is lowercase letters, digits and dashes, so it can
never be `.` or `..` and leave its folder: the SDK's build, publishing and the
contract the Connect server asks by each refuse any other.

## 2. How an App is made

Every official App is a private package in `apps/connect/apps/<id>/`, named
`@kestack/connect-app-<id>`, built only on the
[Connect SDK](../connect/sdk/README.md). There are two:
[Todos](../apps/todos/README.md), the smallest one, and
[Library](../apps/library/README.md), with files and long work.

- **The contract** says everything the App can do, once, for its UI and for an AI.
- **The App server** is `defineAppServer({ contract, table, handlers, files })`:
  one std-toolkit table, the handlers of the contract, and which
  files in its data folder the App UI may read. Run on Node, it keeps its table
  in SQLite in its data folder. Long work, such as a download, is owned by an
  Actor in the server; plain request and answer needs none.
- **The App UI** is `defineAppUi({ contract, app })`: the component to draw,
  given a Layer to reach its server on every Computer, with its rows and files
  kept on the device.
- **The App's cards**, when it draws its own, are `defineAppCards({ contract, cards })`:
  one component for each collection, given its rows and a `change`.
- **`connect-app build`** writes the three files into `dist/`. The Connect
  number is the one the SDK carries, so nobody writes it by hand.

The SDK is published to npm with every other package when **Deploy to
production** merges, on its own `0.0.x` version. Its tarball carries the two
contracts inside it, as `dist/connect/contracts/`, as Connect's contracts
package is private.

## 3. What an App can do

An App's contract is made of three kinds of parts, and nothing else. Files are
apart from it.

| Kind         | What it is                        | An AI gets, when it is described                                  |
| ------------ | --------------------------------- | ----------------------------------------------------------------- |
| `collection` | rows, which the UI always follows | `list_todos`, 50 at a time, and `show_todos` when it has a `card` |
| `single`     | one value, asked for or followed  | `read_summary`                                                    |
| `mutation`   | something the server does         | `add_todo`                                                        |

1. **A collection or a single is a noun, a mutation a verb and a noun.** The name
   is what a person and an AI both read.
2. **Ask only for what the caller knows.** The server fills in ids and times
   that are left out. The same id twice never adds two.
3. **A mutation answers quickly, with the changed row.** Long work goes on in the
   server and shows in the collection.
4. **There is one error, `Refused`**, with a sentence that says what to do.
5. **The server never knows who asks.** What the screen would not let a person do,
   the server refuses too.
6. **Private until described.** A part without `mcp` is only for the App's own UI,
   such as what checks whether yt-dlp is installed.
7. **What an AI can change, it can look up.** A mutation that takes a `videoId`
   needs a collection that lists it.
8. **What is long comes in parts**, such as a transcript, so an AI's answer
   stays small.
9. **A collection people talk about has a `card`**: from one row, its title, a line and
   a picture, the path of one of the App's own files. The
   [Assistant](assistant.md#cards) shows it in a chat, and pressing it opens the App with
   that thing in `Things`. The App shows the thing, or says that it is gone.
10. **An App may draw its own cards**, in `src/app-cards.tsx`, so they can be changed right in
    the chat, as Todos does. A card is a function of its rows, and changes them only with the
    App's own mutations. The SDK does the rest: it follows the theme, shows a change at once,
    puts it back when it failed, and asks for the newest rows when it is seen. It is an
    [MCP App](https://modelcontextprotocol.io/extensions/apps/overview), so an AI's own chat
    that draws those shows the same card.
11. **A thing the App opens itself has an [address](addresses.md) too**: the App says which with
    `Things.show`, and `Things.leave` once it is closed.

## 4. How an App is released

Every deploy releases Connect and every App together, all built from that
commit. How the bucket keeps them is in
[`@kestack/connect-releases`](../releases/README.md).

1. The build of every App is read, and refused when its Connect number is not
   this Connect's, or its id is wrong or taken. If one is refused, nothing is
   published.
2. The files that are not in the bucket yet are uploaded, each under its
   SHA-256, and then the release, which only names them.
3. Cloud is deployed, and then the release is offered: `latest.json` names it,
   and `history.json` keeps it with the commit it was built from.

[`alchemy.run.ts`](../alchemy.run.ts) does this on every stage. A preview or
staging holds only what it built itself, and reads anything else from production.

## 5. How the User chooses

Cloud keeps two things, and every Computer follows them:

- **For the User**: which release Connect is from, and which one each App is from.
  Only **Update** moves them: `Release.Update` Connect and every App with it,
  `Apps.Update` one App. An App that the newest release dropped stays as it was. An App added to a first Computer is the newest that the
  User's Connect can run.
- **For each Computer**: its Apps, each `Running` or `Stopped`. `Apps.Add`,
  `Apps.Start`, `Apps.Stop` and `Apps.Remove` each change one App on one Computer.

A change goes to Cloud first. The Computer's Connect server hears it at its next
check with Cloud, or at once when the Connect UI tells it to `Cloud.Check`, as
it does after each change. It checks in and is answered the whole list. A
Computer that is offline hears it when it is back.

## 6. How an App runs on a Computer

The Connect server's `Computer.CheckIn` is answered with this Computer's Apps, each with
its state and where to download its `server.mjs`, with its sha256. Its Apps Actor
keeps one App Actor for each that is `Running`. A `Stopped` one has none: its
files and its data stay as they are.

```
<Launcher's folder>/users/<account ID>/apps/<id>/
├── <sha256>/         server.mjs, one folder for each build kept
└── data/             the App's data, kept across updates and removals
```

- **No App is in Connect’s database.** The folder is the record: at start, the
  Apps Actor reads `apps/` to find what is installed and what data is left
  behind, and `apps.json` for the last list Cloud answered, so Apps run, and
  stopped ones stay stopped, before Cloud is reached.
- **Download**: `server.mjs` is saved to a `.part` file, checked against its
  sha256, then renamed.
- **Start**: the Connect server starts the App server through cli-platform's
  `Processes`, with only `CONNECT_URL` and `APP_PASS`. The pass is for that
  App and that start, never the Computer's key.
- **Setup**: the App server subscribes to `Setup.Watch` on
  `connect-server/for-app-server` and gets `{ port, key, dataFolder }`. The key
  is new at every start, and stays the same until the App stops.
  A crash is told with `Crash.Report({ why })`.
- **Forwarding**: `<Computer>/apps/<id>/*` is forwarded to the App's port with
  the prefix taken off, plain HTTP and WebSocket alike. An unknown id is
  answered 404, an App that is down 502.
- **Status**: the Connect UI subscribes to `Apps.Watch` on
  `connect-server/for-connect-ui`: each App is `Downloading`, `NotDownloaded`
  with why, `Starting`, `Running` with its key, `Updating` with its key and why
  its update did not download, `Crashed` with why, or `Stopped`. A Local App is
  also `Building` or `NotBuilt`. Data left behind is listed beside, and
  `AppData.Delete` removes it. A download that failed is tried again by itself.
- **Its screen** says which of three went wrong, and why: it was not downloaded,
  it crashed, or it showed nothing in 20 seconds. It crashed when an error left
  nothing on the screen, also after it had opened.
- **Update**: only an App whose `server.mjs` has another sha256 restarts. The new
  one downloads while the old one runs, and starts once the old program has
  ended, as both use the same data. The old folder is then deleted; `data/`
  stays.

## 7. How an AI uses an App

```sh
claude mcp add --transport http connect https://connect.kishore.app/mcp
codex mcp add connect --url https://connect.kishore.app/mcp
```

An AI, on any device, signs in as the User and gets the tools of every App that
runs on their Computers, each under its App's name: `todos_add_todo`,
`library_read_summary`.

```
Claude ── signed in ──▶ Cloud /mcp ── Computer's key ──▶ Connect server /mcp ── App's key ──▶ App server /mcp
```

- **The User allows it, on the Auth Worker's page.** There are two permissions, for every App
  at once: **see**, and **add, change and delete**. A tool needs the first when its App
  says it only reads (`collection`, `single`), and the second otherwise. An AI is
  not shown a tool it has no permission for.
- **It is taken back** on the Auth Worker's Home Page. An AI may go on for up to ten
  minutes, until its token ends.
- **Cloud asks every Computer that is online, each time**, with the key that
  Computer checked in with. One that does not list its tools in 5 seconds is
  left out, and a call may take a minute. It asks only an address of a tunnel, and
  follows no redirect. Cloud keeps none of it, and no key
  reaches the AI.
- **When several Computers have the same tool, it takes one more field**,
  `onComputer`, as each has its own data. With one, there is nothing to choose.
  A call for a Computer that went away is refused, never run on another. A tool
  only reads if every one of them says so.
- **The Connect server has one address for all of its Apps.** It passes a call
  on to its App, so an App's key stays inside Connect.
- **Each App server answers its tools** at `/mcp`, with the key of its `Setup`.
  Once an App runs, its App Actor reads which it has.
- **The Assistant's agents do not come this way.** They ask the Connect server of
  their own Computer: see [the Apps of a chat](assistant.md#the-apps-of-a-chat).
- **What an AI changes shows at once** on every open screen, as any change does.

Each Auth Worker knows one Connect, so an AI signs in to production, staging and a
worktree's own, but not to a pull request's preview.

## 8. How an App is shown

The Connect UI has a **Computers** tab, with the User's Computers and Apps on one
page, and a tab for each App that is on a Computer. Its rules are in
[DESIGN.md](../connect/ui/DESIGN.md).

- **An App has one frame**, for every Computer that runs it. The App shows the
  rows of all of them, or of the one chosen from its title. Its frame is
  sandboxed with only `allow-scripts` and `allow-forms`, and runs the App's UI of
  the User's release, in Connect's theme.
- **An App opened once keeps running** behind the other tabs, until the page
  closes.
- **It is only given a Computer that runs the same build of that App**, so its
  UI never meets another build of its server.
- **The App UI asks the Connect UI** over a `MessageChannel`, by
  `connect-ui/for-app-ui`: which Computers run it, with the address and key of
  each one that can be reached; its rows, in a store of its own; the files it
  keeps on the device; the edges of the screen; a haptic; whether it has an update; and
  `Screen.HoldUntilBack`, which hides a phone's tabs for as long as it is open, and ends when the
  person presses Back or another tab is shown. It then talks to its
  servers directly, at `<address>/apps/<id>/`.
- **What is kept on the device** is kept by the Connect UI, as a sandboxed
  frame has no storage: each App's `ui.mjs`, one IndexedDB database per account and App for its rows, and the
  files the User chose to keep, until the App forgets one or is on no Computer.
  So Connect opens, and its Apps show what they know, with nothing reachable.
  A change an App makes with `offlineMutation` is kept there too, until its Computer is
  back; any other fails on a Computer that is away.

When [Connect runs alone](../connect/ui/README.md#run-it-alone), its Computer is a
Kabuki Machine running its own Launcher and Connect server, and a pretend App
runs in the page on the fake net.

## 9. An App from a folder

A **Local App** is one the User, or their agent, writes in a folder of their own.
It is made as in part 2, with the SDK from npm, and it is never released: the
Computer that has the folder builds it. Everything else about it is as told
above.

```
Add a Local App → Make a new one → the Assistant asks what it is for ─┐
                → From a folder  → pick it ───────────────────────────┴→ Add this App?
        change its code → Reload → the new one runs
```

### Where its code lies

- **A new one lies in `sources/<id>/`**, in the User's folder of Connect, beside `apps/`,
  where the builds and the data are. It begins as the SDK's starter: a small App that works,
  with a README for whoever changes it.
- **Its `node_modules` are links to the SDK on the Computer**, found by the `connect-app`
  command a terminal of the User's has. So nothing is installed, and with no such command the
  agent is told that the SDK is missing.
- **Any other folder will do too**, picked with **From a folder**. Its code stays there.

A Computer's page lists its Local Apps apart from the others: every App added, and whatever
else lies in `sources/`.

| State                        | What it means                                             |
| ---------------------------- | --------------------------------------------------------- |
| **Running**, and how it goes | Added. It has a tab, and its tools are there for an AI.   |
| **Stopped**                  | Added, and resting. **Start** runs it again.              |
| **Not added**                | Only its code is there, in `sources/`. **Add** builds it. |

Removing one never deletes its code: from `sources/` it is Not added again, and from
elsewhere it leaves the list. While the Computer is away, only what was added shows, as only
the Computer knows what is in `sources/`.

### What the folder says

```json
{
  "scripts": { "build": "connect-app build" },
  "dependencies": { "@kestack/connect-sdk": "…" },
  "connect": {
    "id": "pulse",
    "name": "Pulse",
    "icon": "activity",
    "description": "How this Computer is doing"
  }
}
```

The picker shows a folder as an App when its `package.json` names the SDK, has a
whole `connect` block, and what it needs is installed. One that has only some
of that is listed with what is missing. An App that is built another way adds
`"local": { "build": "make app", "output": "out" }` to `connect`: its command, and
where the three files land, `dist` unless said. `icon` is one of `activity`, `check`, `library`, `notebook` and `sprout`;
any other shows as a box.

### How it is built

The first of these that fits, and only that one:

1. `connect.local.build`, run by `/bin/sh`.
2. The `build` script, by the folder's package manager: the one `packageManager`
   names, else the one whose lockfile is nearest, else npm. It has to be on the `PATH` a
   terminal of the User's has.
3. The SDK in the folder's `node_modules`, run by the Node that Connect runs on. So
   a Computer with no package manager can still build.

It has five minutes, and what it left running ends with it. What it printed is shown while it builds, and kept when it fails. The three files are then
checked and copied to the App's own folder, so the folder may change, or go,
while the App runs.

### Who keeps what

| Cloud                                                               | The Computer                                       |
| ------------------------------------------------------------------- | -------------------------------------------------- |
| its id, name, icon, description, folder, and `Running` or `Stopped` | its last good build, its data, how its builds went |

- **`LocalApps.Add` gives it an id of its own**, such as `pulse-local-zt4s`,
  worked out from the Computer and the folder, by its real path, wherever a link to
  it lies. The same folder added again is the same App, with its data. While it is
  there, the picker shows its folder as “Already added”.
- **The Computer's record is `builds.json`**, beside the build in `apps/<id>/`: the
  build in use, the last failure, and the last few builds with how long each took,
  how long the restart took and how large it was. With no build that works it is built
  when it is added, and when Connect starts; otherwise only when asked.
- **Its screens come from its Computer**, at `/local-apps/<id>/<sha256>.mjs`, and
  are kept on the device. That address asks for no key: it answers only to the SHA-256
  of the build in use, which only whoever has the Computer's key hears.
- **`LocalApps.Get` and `.Create` too**: what is in `sources/`, and making a new one there.
- **`LocalApps.Reload` and `.Stop` go straight to the Computer**, and
  `Apps.Watch` says how the build goes. The App hears the same in
  `Release.Watch`, as `local`, and asks with `Release.Update` and `Release.StopBuild`.
- **Every Reload that builds restarts the App's server**, even when no code changed.

## Known gaps

What is left out or done another way than planned, by part. Each is a choice
made on purpose, to come back to.

### The Connect SDK and Todos

- **Logging is `Effect.log` to stdout.** Nothing collects an App's log; the
  Connect server sees only what `Crash.Report` sends when the App crashes.
- **An App needs a table.** `defineAppServer` takes one std-toolkit table; an
  App with no data still names one.
- **One key per start.** `Setup.Watch` is a subscription, but the App server serves
  with the first `Setup` it is sent and ignores any later one. Changing a key
  while an App runs means handling a second `Setup` in the SDK; `Setup` stays a
  subscription so that can come without changing the contract.
- **A call in flight when the address or key changes fails.** Subscriptions
  kept with `keepSubscribed` start again from where they were; a mutation
  fails and replica-toolkit rolls it back.
- **`HANDSHAKE` has no version.** It is fixed as `connect/for-app-ui`; a new
  handshake needs a new tag.
- **The npm package rewrites its imports of `connect-contracts`.** `scripts/pack.ts` copies the
  built files into `dist/connect/contracts/` and rewrites their
  specifiers in `dist/connect/index.js` and `.d.ts`, failing the build if
  either is missing.
- **`ui.mjs` carries its styles in the script.** The CSS goes into a
  `<style>` the script adds, and every font is inlined, so `ui.mjs` is about
  1.8 MB.
- **The build is checked from outside.** The SDK's tests pack it as npm gets
  it, install it in a folder outside the monorepo, and build an App there.
- **The rows of a Computer that no longer runs an App stay on the device** while
  the User has both. They are not shown, and go when the App is on no Computer or
  the Computer is removed.
- **A Collection's `.group(…)` does not open a Computer never read before**,
  though replica-toolkit's docs say so. `Computers.readEach` reads each one.
- **Library's screens have no test.** Its rules, downloads and transcription do.

- **An AI's tools are one Computer's.** On another Computer, add them there.
- **Only a collection's newest 50 rows come at once.** An AI asks for more with
  `skip`; there is no search.
- **Library changes nothing on a Computer that is away.** Todos does, with
  `offlineMutation`.
- **A change that waits is never upgraded.** When a new version of an App can no longer
  read it, it is not sent and not shown.

### Cloud and releases

- **Publishing runs when a build changes.** It is an Alchemy Action whose input
  is the release's hash. A bucket emptied by hand is filled again only with
  `alchemy dev --force` or a changed build.
- **A build is new when its bytes are.** A dependency or a tool that writes other
  bytes makes an update, and restarts what holds it, though nothing else changed.
- **Nothing is ever deleted from the bucket**, so it only grows.
- **There is no going back to an older release.** A bad one is fixed by a newer
  one.
- **Every contract is still at its first revision.** The `connect-prod` Git tag
  does not exist until Connect's first production deploy, so `generate` folds
  the new calls into revision 1.
- **An App that leaves a release keeps running** where it is, and is no longer
  offered to anyone else.

### The Connect server

- **A download stopped half way leaves an empty folder.** The `.part` file is
  removed, but the folder is deleted only at the next start, as is a folder
  that could not be deleted.
- **There is no going back after an update.** A new build that keeps crashing
  stays Crashed until Cloud names another.
- **Updating is not a State of the App.** It is Running while the new build
  downloads beside it.
- **The Apps folder is read once, at start.** A folder made by hand meanwhile
  is not seen until the next start; one that cannot be read counts as empty,
  with a warning.
- **`for-app-server` is reachable through the tunnel.** It shares the port of
  the Connect UI's calls, so anyone with the address can ask it. Only a pass
  made by this run of Connect, for a start now running, is answered.
- **A free port can be taken before the App listens.** The App then ends, and
  is started again on a new port.
- **Running means the App server subscribed to `Setup.Watch`, not that it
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
  through cli-platform's `Processes`, but a Fake breaks and crashes
  Connect itself through the Launcher's `connect-process`.
- **The Apps subscription sends the whole list on every change.** Only a
  list equal to the last one is held back.
- **The handlers' tests are in `src/tests/`, not beside each group.** They
  share one Connect on the fake net.

### Apps from a folder

- **Nothing watches the folder.** A change shows after **Reload**.
- **A build that works but crashes at start does not go back** to the one before.
  The App says why it crashed, and **Reload** is there once the code is mended.
- **Its name, icon and description are read once**, when it is added. To change
  them, remove it and add it again; its data is still there.
- **The data of one that was removed is listed by its id**, as only Cloud knew its
  name.
- **It opens only once its Computer was heard.** Which build is in use is not kept
  on the device, so after the page reloads with the Computer away, it says so
  instead of opening.
- **It is one Computer's.** The same folder on another Computer is another App there.
- **The build runs as the User**, with their files within reach, as anything they
  build themselves does. One under way when Connect is killed outright goes on to its end.

### The Connect UI

- **A new Computer, or a renamed one, shows after a check** when every other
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
- **The Connect UI's file is run by the page that downloads it**, so the page
  runs a script it did not ship. It runs only what Cloud named, once its sha256
  is checked.
- **jsdom never loads a `srcdoc` frame**, so the AppFrames contract test sends its
  `load` itself.

### Running alone

- **What is released is a Fake.** Cloud's Fake packs Connect and its Apps with
  placeholder files.
- **An App's data lasts one start.** Each start binds a new `Memory` table.
- **Connect's pretend Apps are not Todos and Library.** They have the names and
  what the screens show of an App, and no more. Each real App runs alone too.
