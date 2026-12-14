# Agent rules for Connect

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
  its calls and its Plugin door, `<plugin>-plugin.<zone>`. Never rename a
  shipped Plugin.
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
  `protocol/forward`, with a test for every row. Never check access
  anywhere else, and never grant `reach: 'all'` to any Plugin but the
  official `bot` (ADR 0043).
- **Old CLIs keep working.** Computers update the CLI when they like. The
  Heartbeat, the forward, `plugin.json` and a Plugin's MCP tools are
  additive only: add a field or an action, never remove or rename one,
  never make an optional field required. A real break raises the Minimum
  CLI in `cli/package.json` or a Plugin's `minCli`, which locks Computers
  out until they update, so ask the user first and say so in the
  changeset.
- **A Plugin's actions are a contract too.** Its UI may call a Computer
  that runs an older Version, so actions are additive only.

## 4. Where code may import

The monoverse lint checks these; never add an exception to get past one.

- `protocol` imports nothing from Connect.
- `cli` and `cloud` import `protocol` and the kit, never each other.
- A Plugin imports only the kit's three doors: `@kestack/connect-plugin`,
  `/server` and `/ui`.
- The kit's `ui` never imports its `server`, and `server` never imports
  `ui`.
- Presets: `kabuki` for `cli`, `hub` and every Plugin; `default` for
  `protocol`, `cloud`, `deploy` and `dev`. The kit (`plugin`) writes its rules out: the one
  door of `default`, `shared/`, and Kabuki's for the Page Actor it keeps
  in `ui/`. A Plugin's `monoverse.json` also opens `src/plugin.ts` and
  `src/actions.ts` as `doors`, each with its reason, and `src/tables.ts`
  when its `ui/` or `server/` needs it, so they reach them.

A Plugin's folder has seven parts, plus `migrations/` when needed, and
its Skill, `skill.md`, beside `package.json`, which the build ships in its
Package (ADRs 0042, 0063):

```
plugin.ts      Plugin.define
actions.ts     the action signatures, shared by UI and server
tables.ts      std-toolkit tables, frozen versions and snapshots
server.ts      Plugin.server(def, { layer, handlers }), or server/ when it grows
ui/            the screen, a Kabuki tree, Plugin.ui
assets/        files shipped with the Plugin, icon.svg among them
tests/
migrations/    dated folders, only when needed
```

## 5. Before you finish

- For every package you touched, `pnpm -F <package> lint` and
  `pnpm -F <package> test` pass.
- For every Plugin you changed, `ke-connect check` in its folder passes:
  its types, its tests, a build, and its tables against the Version
  before. From this repository,
  `node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/<plugin>`.
- A change to how Connect works updates its words in `CONTEXT.md` and, for
  a decision, a new ADR in `docs/adr/`. Never rewrite an old ADR; mark it
  replaced.
