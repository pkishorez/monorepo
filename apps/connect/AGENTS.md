# Agent rules for Connect

Connect runs code on the User's own Computers and keeps their data there.
Two things must never happen: a Plugin's data is corrupted by Connect, or a
Computer that worked yesterday stops working after a deploy. Every rule
below serves one of those. When a task seems to need breaking one, stop and
ask the user; never work around a check. Use the words in
[CONTEXT.md](CONTEXT.md).

## 1. Plugin data stays readable

A Plugin's data lives in its Plugin data folder on each Computer (its
SQLite database and its Assets). It outlives every Version of the Plugin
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
- **A Plugin Server's tables are `persistent`.** Only fake mode, the
  browser Replica and other caches that can be fetched again may be
  `disposable`.
- **The CLI never reads, changes, moves or deletes Plugin data.** There are
  three exceptions: `ke-connect remove --delete-data`, which the User types;
  the one-time Data move that lifts `plugins/<plugin>/default/` up into
  `plugins/<plugin>/` when a Plugin started running once per Computer (ADR
  0037), which moves only what has no twin there and deletes nothing; and
  Setting aside, before a Computer first runs a fresh Version, one the User
  forced past Cloud's table check with `ke-connect upload --force`: it
  renames `plugin.db` and its `-wal`, `-shm` and `-journal` to
  `plugin.<previous hash>.db` beside them, never onto a name that is taken,
  keeps the Assets and deletes nothing (ADR 0040).
- **A Plugin's id is a key.** An Official Plugin's is its name; one of
  Yours is `<name>--<owner tag>`. It names its data folder, its Asset Refs,
  its Plugin calls and its Plugin UI's subdomain. Never rename a shipped
  Plugin.
- **A Plugin Server declares every table it opens.** `Plugin.server` takes
  them in `tables`; the build writes their snapshots to `tables.json`, Cloud
  refuses an Upload that breaks one, and `Plugin.table` refuses a table not
  declared.

## 2. A new Version, and how a Plugin migrates its own data

When a Computer gets a new Version of a Plugin:

1. **Stop.** The CLI stops the old Plugin Server first, so two never share
   a data folder.
2. **Start.** The new Plugin Server opens its tables. std-toolkit runs its
   own layout migrations, then checks each table's stored snapshot. A
   breaking change is refused and the Plugin is Failed with why. Nothing is
   wiped.
3. **Migrate.** The Plugin runs its own migrations (below), then serves.

Each Plugin owns its migrations, like std-toolkit's `src/migrations/`:

- **Records change by ESchema version.** A field added, renamed or reshaped
  is a new `.evolve(...)` on its ESchema. Old rows are upgraded when they
  are read, so most changes need nothing else.
- **Everything else is a migration folder.** Moving rows to a new entity
  or table, a backfill, reshaping Assets: one folder per migration in
  `src/server/migrations/<yyyy-mm-dd>-<what>/`, with an `index.ts` listing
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

## 3. Old Computers and old Plugins keep working

Computers update the CLI when they like, so several versions talk to one
another at once. Every protocol between the parts is a public contract:

| Contract                                        | Between                                |
| ----------------------------------------------- | -------------------------------------- |
| Heartbeat                                       | every CLI ↔ Cloud                      |
| Host API, and the env a Plugin Server is given  | every Plugin Server ↔ the CLI          |
| Computer API, the Key and Plugin keys           | the Hub and Plugin UIs ↔ the CLI       |
| Cloud API, Plugin UI subdomains, shared modules | every Plugin UI ↔ Cloud                |
| A Plugin's MCP tools, and its API to others     | other Plugins and agents ↔ that Plugin |
| A Version's files and the Version Log           | builds ↔ Cloud ↔ the CLI               |

Rules for all of them:

- **Additive only.** Add an RPC, add an optional field, loosen a check.
  Never remove or rename an RPC, a field, a path, a header or an env var,
  never make an optional field required, never narrow what is accepted.
- **Old callers still decode.** A new field a reader needs gets a default
  for callers that don't send it.
- **A real break raises a minimum, on purpose.** If a Version needs a newer
  CLI, give it a higher Minimum CLI in its Version Log. If Cloud can no
  longer answer an old CLI, raise the Minimum CLI in `cli/package.json`.
  Both lock out Computers until they update, so ask the user first and say
  so in the changeset.
- **A Plugin's API to its own Plugin UI is the exception.** Both ship in
  one Version, and the UI calls only a server of the same Version, so they
  always match. Its MCP tools and its API to other Plugins are still
  additive only.
- **Changing the kit or a shared module makes a new Version of every
  Official Plugin.** `check:plugins` fails until each Version Log's newest
  hash is the current build. Add them in the same PR with
  `pnpm -F connect-dev version:plugin <name> "<line>"`; never edit a
  Version Log by hand.

## 4. Before you finish

- Run the tests of every package you touched, and `pnpm -F connect-dev
  check:plugins` when the kit or a Plugin changed.
- A change to how Connect works updates its words in `CONTEXT.md` and, for
  a decision, a new ADR in `docs/adr/`. Never rewrite an old ADR; mark it
  replaced.
