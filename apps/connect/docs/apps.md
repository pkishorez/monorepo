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
