# Apps in Connect

An App is something the User adds to Connect, such as Todos. This page tells
its story from one end to the other: what an App is, how it is made, how it
is published, how the User chooses it, how it runs on a Computer, and how it
is shown. What is not done yet is gathered at the end. The words are in
[CONTEXT.md](../CONTEXT.md), and the rules in [AGENTS.md](../AGENTS.md#apps).

## 1. What an App is

One version of an App is three files, kept in Cloud's R2 bucket under
`apps/<id>/<version>/`:

| File         | What it is                                                                                          | Who reads it           |
| ------------ | --------------------------------------------------------------------------------------------------- | ---------------------- |
| `app.json`   | The manifest: `id`, `name`, `icon`, `description`, `version`, `needs`, and the sha256 of each file. | everyone               |
| `server.mjs` | The App server: one Node 24 program, every dependency inside it.                                    | the Connect server     |
| `ui.mjs`     | The App UI: one ES module, its styles and fonts inside it.                                          | the Connect UI's frame |

A version is written once and never changed. Cloud serves each file at
`<cloud>/apps/<id>/<version>/<file>`, open to every origin and cached for
ever. `needs` says which version of each Connect contract the App was built
with. Each Cloud contract that carries `app.json`, `cloud/for-connect-server`
and `cloud/for-connect-ui`, holds its own copy of its shape. An id is lowercase
letters, digits and dashes, and a version is numbers between dots, so neither
can be `data`, `.` or `..` and leave its folder. Cloud, the publish plan, the
SDK's build and the Connect server each refuse any other.

## 2. How an App is made

Every App is a private package in `apps/connect/apps/<id>/`, named
`@kestack/connect-app-<id>`, built only on the
[Connect SDK](../sdk/README.md). Todos is the first, in
[`apps/todos/`](../apps/todos/README.md).

- **The App server** is `defineAppServer({ contract, table, handlers })`: the
  App's own RPC contract, one std-toolkit table, and the handlers. Run on Node,
  it keeps its table in SQLite in its data folder.
- **The App UI** is `defineAppUi({ contract, app })`: the component to draw,
  given a Layer with a typed client of its server, haptics and replica-toolkit
  storage.
- **`connect-app build`** writes the three files into `dist/`. It writes
  `needs` from the two contracts the SDK carries,
  `connect-server/for-app-server` and `connect-ui/for-app-ui`, so nobody
  writes it by hand.

The SDK is published to npm with every other package when **Deploy to
production** merges, on its own `0.0.x` version. Its tarball carries the two
contracts inside it, as `dist/connect/contracts/`, as Connect's contracts
package is private.

## 3. How an App is published

An App's version is its `package.json`'s, moved by a changeset. Cloud's deploy
publishes every App, through [`cloud/src/publish-apps/`](../cloud/src/publish-apps/):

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

The deploy is the Alchemy Action `PublishApps` in
[`cloud/alchemy.run.ts`](../cloud/alchemy.run.ts), so it runs on the same
Stages as Cloud and no other. `dev:test` publishes through the same code into
a bucket in memory.

## 4. How the User chooses

Cloud keeps one record per User, **Chosen**, written whole by `Choose` on
`cloud/for-connect-ui`:

```ts
{
  revision: 7,
  connect: '1.4.0',
  apps: [
    {
      id: 'todos',
      version: '0.0.1',
      onNewComputers: true,
      computers: [{ computerId: 'ada-mini', enabled: false }],
    },
  ],
}
```

- `Choose` refuses a version that is not in the Catalog, and an App whose
  `needs` that Connect's `provides` do not fit.
- `Choose` sends `basedOn`, the `revision` it was made from. Cloud writes it
  only when the stored revision is still that one, and counts one on;
  otherwise it refuses, and the Connect UI reads the choice again. A choice
  made on a phone is never undone by one made on a laptop showing an older
  read.
- **An App runs on a Computer** that is listed and enabled, or that is not
  listed when `onNewComputers` ("Add to new Computers") is true. A Computer
  that signs in later gets those Apps with no write.
- After a `Choose`, the Connect UI tells each online Computer's Connect server
  to `CheckWithCloud`. Each part asks Cloud only about itself: the Connect
  server asks for its Apps, and tells its Launcher to ask for Connect.

## 5. How an App runs on a Computer

The Connect server asks Cloud's `WantedApps({ computerId })`, which answers
each App's manifest and where to download its `server.mjs`. Its Apps Actor
keeps one App Actor for each.

```
<Launcher's folder>/apps/<id>/
├── <version>/        app.json and server.mjs, one folder per version
└── data/             the App's data, kept across updates and removals
```

- **There is no Connect database.** The folder is the record: at start, the
  Apps Actor reads `apps/` to find what is installed and what data is left
  behind.
- **Download**: `server.mjs` is saved to a `.part` file, checked against its
  sha256, then renamed. `app.json` is written from the manifest.
- **Start**: the Connect server starts the App server through cli-platform's
  `Processes`, with only `CONNECT_URL` and `APP_PASS`. The pass is for that
  App and that start, never the Computer's key.
- **Setup**: the App server subscribes to `Setup` on
  `connect-server/for-app-server` and gets `{ port, key, dataFolder }`. The key
  is new at every start, and can change while the App runs without a restart.
  A crash is told with `Report({ why })`.
- **Forwarding**: `<Computer>/apps/<id>/*` is forwarded to the App's port with
  the prefix taken off, plain HTTP and WebSocket alike. An unknown id is
  answered 404, an App that is down 502.
- **Status**: the Connect UI subscribes to `Apps` on
  `connect-server/for-connect-ui`: each App is `Downloading`, `Starting`,
  `Running` with its key, `Updating` to a version with its key, `Crashed` or
  `Outdated` with why. Data left behind is listed beside, and `DeleteData`
  removes it.
- **Update**: the new version downloads while the old one runs, then starts.
  An old version's folder is deleted once it is no longer wanted; `data/`
  stays.

## 6. How an App is shown

The Connect UI has two Tabs, **Apps** and **Computers**.

- **Apps** shows a card per App in the Catalog: a switch per Computer, "Add to
  new Computers", and its version. Each change is one `Choose`.
- **Computers** shows each Computer with the status of each App on it, and
  each App it keeps data for but no longer runs, with "Delete data".
- **Opening an App** shows its UI on one Computer, with a switcher when it
  runs on more than one. It is drawn in an iframe sandboxed with
  `allow-scripts` only, loading `ui.mjs` from Cloud for the version that
  Computer runs.
- **The App UI asks the Connect UI** over a `MessageChannel`, by
  `connect-ui/for-app-ui`: `AppServer` gives its server's address on that
  Computer and its key, again whenever either changes; `PlayHaptic` plays a
  haptic on the device. The App UI then talks to its server directly, at
  `<address>/apps/<id>/rpc`.

In the Connect UI's fake world, each Computer is a Kabuki Machine running its
own Launcher and Connect server, each App server runs in the page on the fake
net, and the App UI is drawn in the page over the same `MessageChannel`.

## Known gaps

What is left out or done another way than planned, by part. Each is a choice
made on purpose, to come back to.

### The Connect SDK and Todos

- **No files helper.** No App reads or writes a file yet. `AppData` gives a
  handler the data folder.
- **Logging is `Effect.log` to stdout.** Nothing collects an App's log; the
  Connect server sees only what `Report` sends when the App crashes.
- **An App needs a table.** `defineAppServer` takes one std-toolkit table; an
  App with no data still names one.
- **A `Setup` that moves the port or the data folder ends the App server.**
  Only a new key is taken without a restart.
- **The live key swap is not used yet.** The Connect server sends one key per
  start, and a new start is a new process, so the SDK's handling of a second
  `Setup` never runs today. It is kept for when keys rotate while an App runs.
- **The SDK's build checks the id and version with its own patterns.** The SDK
  packs only the two contracts for Apps, not Cloud's, so it cannot read
  Cloud's copy; the patterns are the same.
- **The App UI keeps its rows in memory.** Its sandboxed frame has no
  storage, so nothing shows before the server answers and nothing works
  offline.
- **No theme reaches the frame.** The App UI draws web-platform's default
  theme, whatever the Connect UI shows.
- **The App UI reads its server's address and key separately at each
  connect.** If `AppServer` changes between the two reads, that connect is
  refused and the next one gets it right.
- **A call in flight when the address or key changes fails.** Subscriptions
  kept with `keepSubscribed` start again from where they were; a mutation
  fails and replica-toolkit rolls it back.
- **An App UI waits for ever if `AppServer` is refused.** It shows its
  `Pending` Skeleton; nothing says why.
- **`HANDSHAKE` has no version.** It is fixed as `connect/for-app-ui`; a new
  handshake needs a new tag.
- **The npm package rewrites two imports.** `scripts/pack.ts` copies the two
  contracts' built files into `dist/connect/contracts/` and rewrites their
  specifiers in `dist/connect/index.js` and `.d.ts`, failing the build if
  either is missing.
- **`ui.mjs` carries its styles in the script.** The CSS goes into a
  `<style>` the script adds, and every font is inlined, so `ui.mjs` is about
  1.8 MB.
- **The build is checked by building Todos.** The SDK's tests check the
  manifest and `needs`, not `buildApp` itself.
- **Todos adds through a Dialog**, has one list, `inbox`, and gives an
  optimistic todo an empty `_u` until the server answers.
- **Todos has no `pnpm dev` and no Scenes of its own.** It runs in the
  Connect UI's fake world or in Connect; its logic is tested by Stories, its
  server by a real client and server.

### Cloud and publishing

- **Cloud runs only on this machine**, so Apps are published only to the
  `local` Stage, when `pnpm dev` deploys it. There is no CI deploy of Cloud
  yet to publish from; when there is, `PublishApps` comes with it.
- **`PublishApps` runs when the list of App versions changes.** It is an
  Alchemy Action whose input is each App's id and version. A bucket emptied
  by hand is filled again only with `alchemy dev --force` or a new version.
- **Every App is built before the plan.** `pnpm bundle` builds each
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
- **An App chosen but no longer in the catalog is left out of
  `WantedApps`**, with a warning. A version is never removed, so it only
  happens by hand.
- **Choosing a Connect by itself skips the checks.** `chooseConnect`, which
  only `dev:test`'s Publish buttons use, keeps the Apps without asking
  whether they still fit.
- **A version is numbers between dots, and a missing number counts as 0.**
  `1.0` and `1.0.0` are the same version; no version can say `beta`.

### The Connect server

- **`app.json` is written from Cloud's answer, not downloaded.** It holds the
  same keys as the published one, not necessarily the same bytes.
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
  the Connect UI's calls, so anyone with the address can ask it. Only a pass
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
  through cli-platform's `Processes`, but the Connect UI's Scenes press the
  Launcher's `connect-process` controls.
- **The Apps subscription sends the whole list on every change.** Only a
  list equal to the last one is held back.
- **The handlers' tests are in `src/tests/`, not beside each group.** They
  share one Connect on the fake net.

### The Connect UI

- **A refused choice is a line on the Apps tab, not a Toast.** An Actor has
  no way to raise a Toast; the line reads "Cloud kept your last choice: …".
- **Deleting data asks in a Drawer**, as there is nothing to type.
- **An opened App covers the Apps tab, not the tab bar.** It is a Stack page
  inside the Apps panel.
- **The frame is found by its element id.** The View draws
  `<div id="connect-app-<id>">`, and the OpenApp Worker waits for it.
- **The three file names are written in three parts.** The SDK's `./contract`
  names them for the build and the Connect UI; Cloud's catalog and the
  Connect server's `AppFiles` name them again, as neither depends on the SDK.
- **Two quick choices can race.** Each sends the revision its optimistic
  write counted to; if the second reaches Cloud first, it is refused and the
  choice is read again.
- **A new version shows late.** The catalog is asked again only once it is a
  minute old and the page regains focus, so no Scene plays an update.
- **No Scene adds a todo.** In jsdom, pressing "Add" in Todos' Dialog never
  reaches its `onSubmit`; the cause was not found. Adding a todo was checked
  by hand in the browser.
- **The Scenes test waits 5 seconds, not 1**, and stubs `matchMedia` and
  `getAnimations`, which jsdom lacks. jsdom never loads a `srcdoc` frame, so
  the AppFrames contract test sends its `load` itself.
- **Computer keys are in DevTools.** `checkWithCloud`'s args hold each online
  Computer's address and key. They never reach an App.
- **Apps and OpenApp have one State each,** so their Scenes cover them. Apps
  has Stories only for the revision a choice carries and a refused choice.
- **Computers are sorted by name**, so the first one an App opens on is
  always the same.

### The fake world

- **The fake catalog is a Fake in `world.ts`.** `published` packs Todos with
  placeholder files for each version its `PublishTodos` Control adds; it
  cannot fail or hold an answer.
- **An App's data lasts one start.** Each start of Todos binds a new `Memory`
  table.
- **The App UI is drawn in the page, not a frame**, so Todos' CSS loads into
  the Connect UI. It has its own React root and id prefix.
- **A Computer joins only while the Connect UI is closed, in the Scenes.**
  The Connect UI asks Cloud for Computers every 5 seconds, longer than a
  Scene waits, so both Computers sign in before Ada opens Connect.
- **Every Computer of the world exists from the start**, as a Machine made
  with the world, its Launcher installed and signed out.
- **Each Computer's `signIn` Fake also holds a browser's Accounts**, which
  nothing on that Computer reads.
