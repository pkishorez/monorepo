# Apps in Connect

## Known gaps: many Computers

- **A Computer joins only while the Connect UI is closed, in the Scenes.**
  The Connect UI learns of a new Computer when it asks Cloud again, every 5
  seconds, and a Scene waits at most 1 second. So the two-Computer Scenes
  sign Ada in on both Computers before she opens Connect. A Scene of a
  Computer coming online while Connect is open waits for a way to ask
  sooner, such as the subscriptions Apps add.
- **Every Computer of the world exists from the start.** A Machine is made
  with the world, so a second Computer is one whose Launcher was already
  installed and signed out, which is how it is for real too. A Computer that
  appears out of nowhere has no Control.
- **Each Computer's `signIn` Fake also holds a browser's Accounts**, which
  nothing on that Computer reads: auth-toolkit's one Sign-in fake gives both
  halves. Only its `DeviceSignIn` is used, by that Computer's Launcher.

## Known gaps: SDK and Todos

- **No files helper.** The plan named one, but no App reads or writes a file
  yet, so it is not built. `AppData` gives a handler the data folder.
- **Logging is `Effect.log` to stdout.** Nothing collects an App's log; the
  Connect server sees only what `Report` sends when the App crashes.
- **Todos adds through a Dialog.** The Launcher's chat that would add one is
  not built.
- **The App's UI keeps its rows in memory.** It runs in a sandboxed frame,
  which has no storage of its own, so nothing shows before the server
  answers and nothing works offline.
- **No theme reaches the frame.** The App's UI draws web-platform's default
  theme, whatever the Connect UI shows.
- **A `Setup` that moves the port or the data folder ends the App's server.**
  Only a new key is taken without a restart; Connect must start the App again
  for anything else.
- **An App needs a table.** `defineAppServer` takes one std-toolkit table; an
  App with no data still names one.
- **The UI reads its server's address and key separately at each connect.**
  If `AppServer` changes between the two reads, that connect offers the old
  key, is refused, and the next one gets it right.
- **A call in flight when the address or key changes fails.** Subscriptions
  kept with `keepSubscribed` start again from where they were; a mutation
  fails and replica-toolkit rolls it back.
- **An App's UI waits for ever if `AppServer` is refused.** It shows its
  `Pending` Skeleton; nothing says why.
- **The npm package rewrites two imports.** Connect's contracts are private,
  so `scripts/pack.ts` copies their built files into `dist/connect/contracts/`
  and rewrites the two specifiers in `dist/connect/index.js` and `.d.ts`. It
  fails the build if either is missing.
- **`HANDSHAKE` has no version.** It is fixed as `connect/for-app-ui`; a new
  handshake needs a new tag.
- **`ui.mjs` carries its styles in the script.** A small build plugin moves
  the CSS into a `<style>` the script adds, and every font is inlined, so
  `ui.mjs` is about 1.8 MB.
- **`for-app-server` is answered wherever the Connect server is reached.**
  It is guarded by the App's pass alone, including through the tunnel.
- **The data folder must exist.** Connect makes it before it sends `Setup`.
- **Todos has one list, `inbox`.**
- **An optimistic todo has an empty `_u` until the server answers.**
- **Todos has no `pnpm dev` and no Scenes.** It runs in the Connect UI's
  fake world or in Connect; its logic is tested by Stories, its server by a
  real client and server.
- **The build is checked by building Todos.** The SDK's tests check the
  manifest and `needs`, not `buildApp` itself, which needs an App's folder.

## Known gaps: Cloud

- **Every contract is still at its first version.** Production has never
  answered `/contracts.json`, so `generate` folds the new calls into `1.0`
  rather than adding a minor.
- **`pnpm dev`'s R2 bucket starts empty.** Nothing uploads an App to it yet;
  the deploy that does is still to build. `dev:test` and the Connect UI's fake
  world serve their Apps from memory.
- **The catalog reads every manifest on each ask.** `Catalog`, and the
  checks of `Choose`, list the bucket and read each `app.json` again. A
  manifest never changes, so a cache would be safe; it waits until there are
  enough Apps for it to matter.
- **A manifest the catalog cannot read is left out with a warning**, as is one
  kept under another App's or version's name. Nothing tells the deploy.
- **An App chosen but no longer in the catalog is left out of `WantedApps`**,
  with a warning. A version is never removed, so it only happens by hand.
- **`dev:test` builds every App to serve it.** Its `bundle` runs each
  `@kestack/connect-app-*` build, and it reads the `dist/` of each folder in
  `apps/connect/apps/`.
- **Choosing a Connect by itself skips the checks.** `chooseConnect`, which
  only `dev:test`'s Publish buttons use, changes the version and keeps the Apps
  without asking whether they still fit.
- **Version order is by the numbers in it.** The catalog sorts versions by
  their dot- and dash-separated numbers; anything else in a version, such as
  `beta`, counts as 0.

## Known gaps: Connect server

- **`app.json` is written from Cloud's answer, not downloaded.** `WantedApps`
  carries each App's manifest, so the Connect server writes
  `apps/<id>/<version>/app.json` from it, beside the `server.mjs` it
  downloads. The file holds the same keys as the published one, not
  necessarily the same bytes.
- **A download stopped half way leaves an empty version folder.** The
  `.part` file is removed, but the folder is only seen, and deleted if no
  longer wanted, at the next start. So is a version folder that could not
  be deleted: the warning is logged and it is tried again at the next start.
- **An updated App's old version is deleted once the new one runs.** There
  is no going back to it: a new version that keeps crashing stays Crashed
  until Cloud names another.
- **Updating and Outdated are not States of the App.** An App that fits no
  `needs` gets no App Actor at all, and the Apps Actor says it is Outdated.
  Updating is Running while Cloud wants another version: the App's download
  Worker runs beside its server, and the App starts the new version once the
  download is done.
- **The Apps folder is read once, at start.** Data left behind is what
  `apps/` held then, and every App that has run since; a folder made by hand
  meanwhile is not seen until the next start. A folder that cannot be read
  counts as empty, with a warning.
- **`for-app-server` is reachable through the tunnel.** It shares the port
  of the Connect UI's calls, so anyone with the address can ask it. Only a
  pass made by this run of Connect, for a start now running, is answered.
- **The Launcher keeps a Fake of its own for Connect.** Both it and the
  Connect server start programs through cli-platform's `Processes`. The
  Launcher's `connect-process` adds only one-at-a-time, but keeps its own
  Fake, because the Connect UI's Scenes press its controls.
- **A free port can be taken before the App listens.** `freePort` listens on
  port 0 and closes; another program may take the port before the App's
  server opens it. The App then ends, and is started again on a new port.
- **Running means the App's server subscribed to `Setup`, not that it
  listens.** It opens its port just after, so a request in that moment is
  answered 502; the App's UI connects again, as it does after any drop.
- **Only HTTP/1.1 is forwarded.** On a real Computer the bytes are piped
  as they come, the WebSocket upgrade included, so every header crosses.
  Bytes a client sends after the upgrade request but before the answer are
  lost, as Effect does not give them; no WebSocket client sends any.
- **On the fake net, Apps are reached message by message.** The fake net
  carries no raw sockets, so its `Forwarding` reads each request and frame and
  sends it again: compression is undone, several `set-cookie` headers arrive
  joined, and of a WebSocket's headers only the subprotocols cross. The real
  and the fake pass one contract test; what only the real one does is tested
  on its own.
- **The Apps subscription sends the whole list on every change** of the
  Apps Actor, such as a check with Cloud that changed nothing it shows. Only
  a list equal to the last one is held back.
- **`WantedApp` carries the whole manifest.** Cloud reads it anyway, so the
  Connect server needs no second request before it starts an App.
- **The handlers' tests are in `src/tests/`, not beside each group.** They
  share one Connect on the fake net, which serves every route, so a helper
  beside a group would import the groups beside it.

## Known gaps: Connect UI

- **A refused choice is a line on the Apps tab, not a Toast.** A Toast is
  raised by a call, and an Actor has no way to make one; the line reads
  "Cloud kept your last choice: …" until the next choice.
- **Left-behind data is on the Computers tab.** Each Computer lists the Apps
  it keeps data for but no longer runs, with "Delete data". The Apps tab
  shows only what Cloud offers.
- **Deleting data asks in a Drawer.** It cannot be undone, so it asks, as the
  guidelines say; there is nothing to type.
- **An opened App covers the Apps tab, not the tab bar.** It is a Stack page
  inside the Apps panel.
- **The frame is found by its element id.** The View draws
  `<div id="connect-app-<id>">`, and the OpenApp Worker waits for it with a
  `MutationObserver`. A Worker has no other way to reach what its View drew.
- **`ui.mjs` is written twice.** `services/app-frames/real` names the file
  the SDK's build writes and the path Cloud serves it at.
- **The fake catalog is a Fake in `world.ts`.** `published` packs Todos with
  placeholder files for each version its `PublishTodos` Control adds; it
  cannot fail or hold an answer.
- **A new version shows late.** The catalog is asked again only once it is a
  minute old and the page regains focus, so no Scene plays an update: no
  Control makes the page ask sooner. Update by hand in DevTools: publish,
  wait a minute, leave and come back to the tab.
- **An App's data lasts one start, in the fake world.** Each start of Todos
  binds a new `Memory` table.
- **The App's styles reach the page in the fake world.** Todos' UI is drawn
  in the page itself, not in a frame, so its CSS loads into the Connect UI.
- **The in-page App has its own React root,** with its own id prefix so its
  labels do not take Connect's ids.
- **No Scene adds a todo.** In jsdom, pressing "Add" in Todos' Dialog never
  reaches Todos' `onSubmit`, though the field takes the text; the cause was
  not found. Adding, seeing it, and seeing it again after a reopen was
  checked by hand in the browser.
- **The Scenes test waits 5 seconds, not 1.** An App's UI loads in the page
  beside Connect and takes longer than a second in jsdom. The test stubs
  `matchMedia` and `getAnimations`, which jsdom lacks.
- **jsdom never loads a `srcdoc` frame.** The AppFrames contract test sends
  the frame's `load` itself.
- **Computer keys are in DevTools.** `checkWithCloud`'s args hold each
  online Computer's address and key, as Commands' args are shown. They never
  reach an App: an App gets only its own server's address and its own key.
- **Apps and OpenApp have one State each,** so they have no Story tests;
  their Scenes cover them.
- **Computers are sorted by name** in the Apps tab and the switcher, so the
  first one an App opens on is always the same.
