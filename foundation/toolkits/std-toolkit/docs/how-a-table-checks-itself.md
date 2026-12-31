# How a table checks itself

A table keeps a copy of the shapes its data was saved under: its **stored
snapshot**. Before the code uses the table, a setup compares the code's shapes
with that copy, and brings the rows up to date. This page says what the setup does, in what order, and why the
order matters. The decisions behind it are in
[ADR 0019](./adr/0019-table-mode-and-stored-contract.md) and
[ADR 0020](./adr/0020-the-snapshot-lives-in-the-table.md) and
[ADR 0021](./adr/0021-tables-reindex-themselves-and-have-versions.md).

## What is stored

Two kinds of item, in the table itself:

- `__snapshot`: one item, with the keys and indexes, every entity, the mode, and
  a hash.
- `__snapshot_version`: one per version of every ESchema, by
  `<schema>@<version>`, with its place in the schema's list, from 0.

A later version of the table keeps its own two, under its prefix. What a move
between versions stores is in [How a migration runs](./how-a-migration-runs.md).

Names that start with `__` belong to std-toolkit. These items describe the
table, not its rows, so scans, removals and change notices skip them, and only a
setup writes them. They sit in an empty partition, so one query reads them all.
They have no secondary keys, so a setup reads and writes them through the
primary key alone, even when an index is still missing.

Their fields are their own. A change to the snapshot document does not change
what a table stores: that takes a new version of one of these two ESchemas.
A version's shape is stored as given. If it were described field by field, the
language of shapes would fill thousands of lines of every snapshot file, and
move them whenever it gains a word.

The list of local secondary indexes keeps the order the table declares them in.
A snapshot sorts them by name, but Alchemy replaces a DynamoDB table when that
order changes, so the order must be known.

## The hash

The hash covers every value of the two kinds of item and the order of the
local secondary indexes. It leaves out the mode, which is beside it, and itself.
When `__snapshot` holds the code's hash and mode, nothing else is read: an
unchanged table costs one read.

This is why it is a cryptographic hash. Two different snapshots with one hash
would skip the check. An item from before the hash existed reads as having none,
so its table is checked in full once.

**A hash is stored only when every item matches it.** Any write but the last
clears it.

## The plan

With no stored snapshot:

- a table with no rows takes the code's as its first;
- a persistent table with rows keeps them;
- a disposable one with rows is wiped.

Version items with no `__snapshot` are left by a first setup that stopped. The
entities whose versions it got to are taken as stored, and the data as
persistent, since its mode is not known.

With one:

- A persistent table never becomes disposable, and refuses a breaking change, one
  that cannot be judged, and a snapshot it cannot read.
- A disposable table is wiped for any of those.
- Either is reindexed for a change that needs its index keys written again: a new
  index or pattern, or a new version of a shape in a table that has an index,
  since its upgrade may change a field the index uses. A
  disposable one is wiped only when that fails.
- Data written while a table was disposable stays disposable until a setup
  records it as persistent.
- A mode that does not read counts as persistent, the careful reading.

The plan is made before anything is written, so a deploy can check without
changing anything.

## The order of the writes

A setup can stop between any two writes. So each write leaves something the next
setup can compare with, whether it runs the same code or the code before:

1. The indexes the table lacks, then the rows whose index keys are not the ones
   the code derives. A row's value and its `_u` stay.
2. `__snapshot`, with the indexes the code adds and no hash. This one is skipped
   when it would be the only write.
3. The versions. A schema comes after the schemas it names, and its versions in
   order, so nothing names a schema that is not there, and no list has a gap.
4. Tombstones for the versions the code no longer has. Only a wipe leads here, so
   there are no rows to lose track of.
5. `__snapshot` as the code has it, with the hash.

So the new snapshot is stored only once the work it stands for is done. A setup
that stopped is seen as the same difference by the next, which does it again.

## Two setups at once

No step needs a transaction. Each write holds only while the item is as it was
read: a new item must not exist yet, a changed one must have the same `_u`. A
write that fails means another setup was first:

- If it wrote exactly the same item, that item is left as it is. This says
  nothing about the others: the other setup may have written a version this one
  never read. So the table is read once more, and the hash is stored only when
  nothing but `__snapshot` is left to write.
- Otherwise the setup starts over from the read, at most three times.

A wipe holds only while `__snapshot` is still the one read. Without that, a setup
that read an old snapshot could wipe a table another had just made persistent.

## In each database

A database gives setup four things: its rows, its rows without an index, a way to
make the missing indexes, and a way to empty the table. The rest is written once,
in `src/db/migrations`, in this order:

1. Make the physical table when it is missing. Leave an existing one alone.
2. Find the version the table is on, and
   [migrate](./how-a-migration-runs.md) it when that is an older one.
3. Check the snapshot. Refuse, or wipe, before anything else is changed.
4. Make the missing indexes, reindex, and store the snapshot.

**SQLite**, and D1 and Durable Objects with it, cannot change a primary key in
place. The check reads through the key the table has, and a plan for a table
under another key is refused before the snapshot is written. Otherwise the
snapshot would claim a key the table does not have. A wipe drops the table and
makes it again, in one transaction. Two setups may add the same index at once:
the one that finds it there leaves it.

**IndexedDB** makes a store or an index only in a version change, so each of those
is one. A wipe walks the store itself, since the indexes may not be ready yet. A
layer used before setup finds no store, and says to run setup.

**DynamoDB** is checked at deploy before Alchemy touches the table. Then comes
Alchemy's table, then the setup. A deploy stopped before the setup leaves the
older snapshot for the next one to compare with. A DynamoDB table is never wiped,
in either mode. A disposable one with rows and no snapshot is refused for the same
reason: nothing says what those rows are.

Alchemy can only add a global secondary index in place. For a new name, a new
primary key, any other index change, or a new order of local secondary indexes,
it replaces the table. So all of those are refused. The check compares with three
things, because each can be missing: the live table's keys, the stored snapshot,
and what the last accepted deploy asked for. The live table cannot tell the order
its local secondary indexes were declared in: DynamoDB lists them in its own. The
check is an Alchemy Resource and the setup an Action, because only a Resource is
told what the last deploy had, and with it that the physical name changed.

**Memory** starts empty every time, so it has no setup. Its layer checks that the
table holds every entity defined on it.

A reindex reads a row another writer changed meanwhile again on its next pass, up
to five: that writer may run older code, so its row may lack the new keys. It
writes the keys and leaves the rest of the row as it is, so older code still reads
it.

Older code that is still running after the reindex can save a row without the new
keys. That row is whole, but the new index does not list it until it is saved
again. `StdTable.scan`, `drift` and `reindex` find and mend such rows.

A changed key of an index in use is written over the old one. The release before
then finds no rows by its old key. Where both releases must run for a while, add a
new index beside the old one.

## Retired Alchemy resources

Alchemy cannot deploy a stage whose state holds a resource of a type it does not
know. So `src/alchemy/retired` still names the types earlier releases made. A
stage lets go of the ones it holds. They held only a copy, so deleting one does
nothing.
