# Agent rules for Connect

**This Connect is dead code, kept only to read for ideas** while
[Connect V2](../connect-v2/AGENTS.md) is built, then deleted. Its
`package.json` files are gone, so nothing installs, checks or deploys it.
Never change it. The rest of this file is how it used to work.

Connect runs code on the User's own Computers and keeps their data there.
Two things must never happen: a Plugin's data is corrupted by Connect, or a
Computer that worked yesterday stops working after a deploy. Every rule
below serves one of those. When a task seems to need breaking one, stop and
ask the user; never work around a check. Use the words in
[CONTEXT.md](CONTEXT.md).

## 1. Plugin data stays readable

A Plugin's data lives in its Plugin data folder on each Computer (its
SQLite database and its Files). It outlives every Version of the Plugin
and of the CLI. A Plugin only moves forward: there is no rollback, and the
CLI keeps no copies of Plugin data. Keeping the data right is the Plugin's
job, so these rules are how a Plugin does it.

- **Shipped schema versions are frozen.** To change a stored record (add,
  remove, rename or retype a field, tighten a check), add a new version
  with `.evolve(...)` and a migration. Never edit, reorder or delete a
  version that has shipped.
- **Stored names are frozen.** Never rename or remove a persistent table's
  `logicalName`, an entity's name, its id field or its primary key. An
  entity no longer used stays defined. To reshape data, write it to a new
  table name and keep the old one readable.
- **Snapshots are the source of truth.** Every Std Table a Plugin, the CLI
  or Cloud opens has a `db/tests/` test with `expectTableShippable` against
  a committed `*.snapshot.json`, and `expectUpgradable` for each ESchema.
  Never hand-edit or delete a snapshot file. Only `vitest -u` updates one,
  and it only writes safe changes. If the test says a change is breaking,
  the change is wrong, not the snapshot.
- **A Plugin's tables are `persistent`.** Only fake mode, the
  browser Replica and other caches that can be fetched again may be
  `disposable`.
- **The CLI never reads, changes, moves or deletes Plugin data.** There are
  three exceptions: `ke-connect remove --delete-data`, which the User types;
  the one-time Data move that lifts `plugins/<plugin>/default/` up into
  `plugins/<plugin>/` when a Plugin started running once per Computer (ADR
  0037), which moves only what has no twin there and deletes nothing; and
  Setting aside, before a forced update the User typed as `ke-connect
  update <plugin> --force`: it renames the database and its `-wal`, `-shm`
  and `-journal` beside them, never onto a name that is taken, keeps the
  Files and deletes nothing (ADRs 0040, 0044).
- **A Plugin's name is a key.** It names its data folder, its Files' paths,
  its calls and its Plugin route, `/p/<plugin>/`. Never rename a shipped
  Plugin.
- **A Plugin declares every table it opens.** `Plugin.define` takes them
  in `tables`; the build writes their snapshots to `tables.json`, the CLI
  refuses to switch to a Version that breaks one, and `Plugin.table`
  refuses a table not declared (ADRs 0042, 0044).

## 2. A new Version, and how a Plugin migrates its own data

When a Computer gets a new Version of a Plugin:

1. **Check.** The CLI checks the new `tables.json` against the
   `tables.json` of every Version it ran there, kept beside the Plugin data,
   never read from it. If it would break, the old Version keeps running and
   the CLI reports why, unless the User forced it.
2. **Stop.** The CLI stops the old Plugin server first, so two never share
   a data folder.
3. **Start.** The new Plugin server opens its tables. std-toolkit runs its
   own layout migrations, then checks each table's stored snapshot. A
   breaking change is refused and the Plugin is Failed with why. Nothing is
   wiped.
4. **Migrate.** The Plugin runs its own migrations (below), then serves.

Each Plugin owns its migrations, like std-toolkit's `src/db/migrations/`:

- **Records change by ESchema version.** A field added, renamed or reshaped
  is a new `.evolve(...)` on its ESchema. Old rows are upgraded when they
  are read, so most changes need nothing else.
- **Everything else is a migration folder.** Moving rows to a new entity
  or table, a backfill, reshaping Files: one folder per migration in
  the Plugin's `migrations/<yyyy-mm-dd>-<what>/`, with an `index.ts` listing
  them oldest first.
- **Each migration runs once, in order, and is recorded.** The Plugin keeps
  which ones it ran in its own table. At start, before its tree opens, it
  runs every migration it has not run yet.
- **A migration is safe to run again.** It checks what is there before it
  writes, so a crash halfway is fixed by the next start.
- **A migration only adds.** It writes the new shape beside the old one and
  never deletes the old data in the same Version. Old data can be removed
  only by a later Version, once the new shape has shipped.
- **A migration imports nothing that may change.** It keeps its own copy of
  the old shapes it reads, so it still works after the Plugin moves on.
- **Every migration has a test**: data as the previous Version left it, run
  the migration, check the result, then run it again and check nothing
  changed.

## 3. Three lines, and nothing else

Connect is three boxes joined by three lines (ADR 0041): You → Cloud,
Computer → Cloud (the Heartbeat), and Cloud → Computer (the signed
forward). Words are in [CONTEXT.md](CONTEXT.md).

- **The three lines are the only lines.** Never add a call that skips the
  Worker, hands the Browser a Tunnel URL or a key, or lets a Plugin call
  another Plugin. A new line, or a new caller on a line, needs an ADR and
  the user's OK first.
- **One `mayCall`.** Every access decision is `mayCall(caller, target)` in
  `@kestack/connect-cloud-contract/forward`, with a test for every row. Never check access
  anywhere else, and never grant `reach: 'all'` to any Plugin but the
  official `bot` (ADR 0043).
- **Old CLIs keep working, within a Generation.** Computers update when
  their User taps Update. Contract Generations are the only gate between
  versions: nobody types a minimum. The CLI sends its Generations on every
  Heartbeat and must; a CLI that sends none, or another Heartbeat
  Generation, is refused with the line to run
  `npm i -g @kestack/connect@latest`. Every `plugin.json` names its
  `contracts`; one that names none is refused with a line to rebuild it. A
  break raises a Generation (below), which marks every Computer on the old
  one Update required, so ask the user first and say so in the changeset.
- **A Plugin's actions are a contract too.** Its UI may call a Computer
  that runs an older Version, so actions are additive only.
- **Every contract has a snapshot test** (ADR 0069): Cloud's lines, Host
  RPC, the Host API, and each Plugin's `actions.snapshot.json`, all with
  `expectContractShippable`. `vitest -u` writes a quiet change. A breaking
  one needs `CONTRACT_BREAK=1 vitest -u`, which raises its generation: ask
  the user first. Never hand-edit a contract snapshot.
- **A Plugin page fetches nothing itself.** It runs only in a Hub Frame and
  speaks only Host RPC over the port it hands the Hub: no URL, cookie, zone,
  `fetch` or WebSocket. On the web its Frame allows no network at all; a File
  shows only by the link the Host gives (ADR 0067). A Plugin UI that needs
  something new from outside needs a new Host RPC call first.

## 4. Packages, and where code may import

Each box and each contract is its own package (ADR 0067). Only `cli` and
`kit/plugin` are published; every other package is private.

| Folder              | Package                               | Imports from Connect                         | Preset    |
| ------------------- | ------------------------------------- | -------------------------------------------- | --------- |
| `contracts/plugin/` | `@kestack/connect-plugin-contract`    | nothing                                      | `default` |
| `contracts/cloud/`  | `@kestack/connect-cloud-contract`     | `contracts/plugin`                           | `default` |
| `contracts/host/`   | `@kestack/connect-host-contract`      | `contracts/plugin`                           | `default` |
| `cloud/`            | `@kestack/connect-cloud`              | `contracts/cloud`, `contracts/plugin`        | `default` |
| `hub/`              | `@kestack/connect-hub`                | the three contracts                          | `kabuki`  |
| `deploy/`           | `@kestack/connect-deploy`             | `cloud`, `hub`, their contracts              | `default` |
| `shell/`            | `@kestack/connect-shell`              | `hub` (its `./shell` config)                 | `default` |
| `cli/`              | `@kestack/connect` (published)        | `contracts/cloud`, `contracts/plugin`        | `kabuki`  |
| `kit/server/`       | `@kestack/connect-plugin-server`      | `contracts/plugin`                           | `default` |
| `kit/ui/`           | `@kestack/connect-plugin-ui`          | `contracts/plugin`, `contracts/host`         | `kabuki`  |
| `kit/plugin/`       | `@kestack/connect-plugin` (published) | `contracts/plugin`, `kit/server`, `kit/ui`   | `default` |
| `plugins/<name>/`   | `@kestack/connect-plugin-<name>`      | `@kestack/connect-plugin` (and `ke-connect`) | `kabuki`  |
| `dev/`              | `connect-dev`                         | every package, through its `exports` only    | `default` |

- `contracts/cloud` and `contracts/host` never import each other; `kit/ui`
  never imports `contracts/cloud`, and `kit/server` never imports `kit/ui`.
- `cloud` and `hub` never import each other; only `deploy` puts them in one
  Worker. Neither imports `shell`.
- A Plugin imports only the kit's three doors: `@kestack/connect-plugin`,
  `/server` and `/ui`. Its `monoverse.json` opens `src/plugin.ts`,
  `src/actions.ts` and `src/tables.ts` as `doors`, each with its reason.
- One package reaches another only through its `exports`, never into its
  `src/`; `dev` too, which takes the CLI through `@kestack/connect/testing`.
  The one exception left: `dev` reads the todos Plugin from its folder,
  since a Plugin has no `exports`.
- The monoverse lint checks the rest; never add an exception to get past
  one.
- A private contract or kit package is read from its `dist/` by default:
  build it (`pnpm --filter '<package>...' build` builds it and what it
  needs, in order) before a package that imports it builds or runs outside
  the `@kestack/source` condition.

A Plugin's folder keeps its code under `src/`, plus its Skill, `skill.md`,
beside `package.json`, which the build ships in its Package (ADRs 0042,
0063):

```
src/plugin.ts      Plugin.define
src/actions.ts     the action signatures, shared by UI and server
src/tables.ts      std-toolkit tables, frozen versions and snapshots
src/server/        Plugin.server(def, { checks, layer, handlers }): thin handlers over a Kabuki tree
src/ui/            the screen, a Kabuki tree, Plugin.ui
src/assets/        files shipped with the Plugin, icon.svg among them
src/migrations/    dated folders, only when needed
```

## 5. Where a test belongs

Four rings, each catching a break where it happens:

1. **Contract** (`contracts/*/src/tests/`): each Schema round-trips, the
   `mayCall` truth table, signing, `plugin.json` and `tables.json`, and each
   Host RPC group across a real `MessageChannel`. No box, no network.
2. **Box** (inside each package): an Actor's Stories and tests on its
   Fakes; `cloud`'s Worker in memory over Node SQLite; the Hub's Host server
   and the kit's Host client each against the contract; a Plugin's server
   with `Plugin.test`, its UI with `Plugin.layer`, its tables'
   `db/tests/` snapshots, and `ke-connect check`.
3. **Seam** (`dev/tests/seams/<left>-<right>/`): two real boxes across one
   contract, over an in-memory line: `cli-cloud`, `hub-cloud`, `hub-kit`.
4. **End to end** (`dev/tests/e2e/`): a few journeys through every box,
   from a Plugin page to its Computer's SQLite.

A bug goes into the lowest ring that can show it.

## 6. Shipping

The rules for every app are in the [root AGENTS.md](../../AGENTS.md#shipping).
Connect adds:

- **The Runtime ships with Cloud, the Launcher after it.** A release deploys
  Cloud, which ships the Runtime beside its Plugins, then publishes the
  Launcher to npm, so a fresh install always finds a Runtime to fetch. A new
  Cloud must keep working with the CLIs already running, which the rules in
  §3 enforce, and the Launcher's call, `/rpc/cli/latest`, never changes.
- **Test with a Computer of its own.** Staging and each preview show the
  command that runs theirs, named for its Stage, such as `pr12`, with its own
  folder. Never point `main`, a User's own Computer, at either.

## 7. Before you finish

- For every package you touched, `pnpm -F <package> lint` and
  `pnpm -F <package> test` pass, and `pnpm -F connect-dev test` when you
  changed a contract or how a box speaks it.
- For every Plugin you changed, `ke-connect check` in its folder passes:
  its types, its tests, a build, and its tables against the Version
  before. From this repository,
  `node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/<plugin>`.
- A change to how Connect works updates its words in `CONTEXT.md` and, for
  a decision, a new ADR in `docs/adr/`. Never rewrite an old ADR; mark it
  replaced.
