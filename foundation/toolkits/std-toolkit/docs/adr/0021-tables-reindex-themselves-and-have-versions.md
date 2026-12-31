# A table reindexes itself, and a breaking change is a new version of it

A persistent table meets three kinds of change, and each has one answer. This
replaces the warning [ADR 0019](0019-table-mode-and-stored-contract.md) and
[ADR 0020](0020-the-snapshot-lives-in-the-table.md) gave for a change that needs a
backfill, and the new physical table that was the only way past a breaking one.

| Change         | When                                                                         | What the author writes               | What runs                         |
| -------------- | ---------------------------------------------------------------------------- | ------------------------------------ | --------------------------------- |
| **Compatible** | a new entity, an appended version                                            | the change                           | nothing                           |
| **Reindex**    | an index or a pattern added or changed, or a new version of an indexed shape | the change                           | index keys are rewritten in place |
| **Breaking**   | another primary key; an entity removed, renamed, split or merged             | a new version of the table, one step | rows are copied to the new one    |

The line between the last two is whether the rows themselves must change. Index
keys are derived from a row, so the toolkit can always rebuild them. What an old
row becomes, only the author knows.

**Setup is the one place a table changes**, on every database, and it takes one
thing: `Migrations.make(App, steps)`, the table's current version and the steps to
it. `X.setup(migrations, config)` prepares, `X.layer(App, config)` runs. This
replaces the `bind` of [db's ADR 0009](../../src/db/docs/adr/0009-define-make-bind.md),
`D1.table` and `DynamoDB.table`, and setup on first use. An app sees only its
latest table.

**A step is a function from one old row to new ones**, for every entity of the old
version, or `'keep'` or `'drop'`. It may read the old version and never writes. A
database several versions behind runs each step in turn.

**Every version shares one physical table.** A later version's rows have `__v2#`
before their partition keys and entity names; v1 has none. So a new version needs
no infrastructure, and nothing about it is told twice.

**One write switches.** The run's own row, marked done, says which version is live.
A failed or stopped run leaves the old version live and whole. The next run starts
over. The old version is deleted by the next migration.

**Keeping old code from writing meanwhile is the author's job.** The toolkit does
not check each write for it.

How it runs is in [How a migration runs](../how-a-migration-runs.md).

## Consequences

- `onBackfill` is gone. A disposable table is reindexed too, and wiped only when
  that fails.
- A layer never prepares a table. A layer of v2 or later looks once at the live
  version, so a table nobody set up fails instead of looking empty.
- Moving a table needs room for two versions of it, and writes every row once.
- `__snapshot_entity` is gone: the entities are in `__snapshot`. No code moves the
  earlier layout, nor the `_std_contract` of ADR 0019: a disposable
  table is emptied once, and a persistent one is refused as `unreadable` until its
  `__snapshot` rows are deleted by hand.
- Every name is given: `tableName` to each `setup` and `layer`, and Alchemy's id to
  each deploy. The name in `StdTable.define` is only the logical one.
- A run that may have lost its lock is stopped by time: it writes nothing once 45
  seconds have passed since it last said it is alive, and another waits 60.

## Considered options

- **A table name or an Alchemy id taken from the logical name**: rejected. In
  DynamoDB, renaming one would quietly make a new table and delete the old.
- **Checking the lock in the transaction of each write**: rejected for now. It costs
  one more read for every row moved, to guard against a run that stands still
  for 15 seconds between its check and its write.
- **A second physical table for each version**: rejected. In DynamoDB it is
  infrastructure that must exist before, and an app would have to change its name
  everywhere at once.
- **Copying the table for an index change**: rejected. It doubles the data to
  rebuild something derived.
- **A mapping that writes for itself**: rejected. Its result would depend on the
  order rows arrive in, and it could not safely run twice.
- **Going on with a stopped run**: rejected for now. A step fixed in between would
  mix rows from both.
- **Both versions live, each write going to both**: rejected. Old code does not
  know the new version.
- **A record of its own for the live version**: rejected. It would have to be kept
  in step with the runs that already say so.
