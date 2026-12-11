# How a table checks itself

A table keeps a copy of the shapes its data was saved under: its **stored
snapshot**. Before the code uses the table, a setup compares the code's shapes
with that copy. This page says what the setup does, in what order, and why the
order matters. The decisions behind it are in
[ADR 0019](./adr/0019-table-mode-and-stored-contract.md) and
[ADR 0020](./adr/0020-the-snapshot-lives-in-the-table.md).

## What is stored

Three kinds of item, in the table itself:

- `__snapshot`: one item, with the keys and indexes, the mode, and a hash.
- `__snapshot_entity`: one per entity, by its name.
- `__snapshot_version`: one per version of every ESchema, by
  `<schema>@<version>`, with its place in the schema's list, from 0.

Names that start with `__` belong to std-toolkit. These items describe the
table, not its rows, so scans, removals and change notices skip them, and only a
setup writes them. They sit in an empty partition, so one query reads them all.
They have no secondary keys, so a setup reads and writes them through the
primary key alone, even when an index is still missing.

Their fields are their own. A change to the snapshot document does not change
what a table stores: that takes a new version of one of these three ESchemas.
A version's shape is stored as given. If it were described field by field, the
language of shapes would fill thousands of lines of every snapshot file, and
move them whenever it gains a word.

The list of local secondary indexes keeps the order the table declares them in.
A snapshot sorts them by name, but Alchemy replaces a DynamoDB table when that
order changes, so the order must be known.

## The hash

The hash covers every value of the three kinds of item and the order of the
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

Entity or version items with no `__snapshot` are still a baseline. Only a setup
stopped under an earlier order of writes leaves that. Their mode is not known, so
the data is taken as persistent.

With one:

- A persistent table never becomes disposable, and refuses a breaking change, one
  that cannot be judged, and a snapshot it cannot read.
- A disposable table is wiped for any of those, and for a change that needs its
  index keys written again, unless the database can do that.
- Data written while a table was disposable stays disposable until a setup
  records it as persistent.
- A mode that does not read counts as persistent, the careful reading.

The plan is made before anything is written, so a deploy can check without
changing anything.

## The order of the writes

A setup can stop between any two writes. So each write leaves something the next
setup can compare with, whether it runs the same code or the code before:

1. `__snapshot`, with the indexes the code adds and no hash. No entity item then
   names an index `__snapshot` lacks. This one is skipped when it would be the
   only write.
2. The versions. A schema comes after the schemas it names, and its versions in
   order, so nothing names a schema that is not there, and no list has a gap.
3. The entities.
4. Tombstones for what the code no longer has. Only a wipe leads here, so there
   are no rows to lose track of.
5. `__snapshot` as the code has it: the mode, the indexes it removes, and the
   hash.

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

**SQLite**, and D1 and Durable Objects with it:

1. Create the table when it is missing. Leave an existing one alone.
2. Check that the table can take the keys and indexes, changing nothing.
3. Run the migrations.
4. Check the snapshot. A wipe drops the table and makes it again, in one
   transaction.
5. Add missing index columns and indexes, and replace the ones that do not fit.

Indexes come last, so a refused change leaves the table as it was. SQLite cannot
change a primary key in place, and only a wipe makes the table again. So the
check reads through the key the table has, and any other plan for a table under
another key is refused before the snapshot is written. Otherwise the snapshot
would claim a key the table does not have.

**IndexedDB** prepares a store the first time it is opened, because its schema
lives in the request that opens it:

1. Run the migrations and create a missing store, in one version change.
2. Check the snapshot. A wipe deletes the rows in one transaction. It walks the
   store itself, since the indexes are not ready yet.
3. Add or replace indexes, and write the rows' index keys again when needed. A
   persistent store always does this. A disposable one can be told to throw its
   rows away, and does so when they cannot be written again.
4. Write the snapshot, last. A setup stopped before this owes step 3 again.

A row another tab wrote meanwhile is read again on the next pass, up to five:
that tab may run older code, so its row may lack the new keys.

**DynamoDB** is checked at deploy. A check runs before Alchemy touches the
table, then Alchemy's table, then a record writes the snapshot. A deploy stopped
before the record leaves the older snapshot for the next one to compare with.
A DynamoDB table is never wiped, in either mode, so rows with no snapshot are
kept.

Alchemy can only add a global secondary index in place. For a new name, a new
primary key, any other index change, or a new order of local secondary indexes,
it replaces the table. So all of those are refused. The check compares with three
things, because each can be missing: the live table's keys, the stored snapshot,
and what the last accepted deploy asked for. The live table cannot tell the order
its local secondary indexes were declared in: DynamoDB lists them in its own.

Deleting the record from a stack leaves the snapshot: it goes when the table
does.

**Memory** starts empty every time, so its setup only checks that the table
holds every entity defined on it.

## Moving older layouts

`src/db/migrations` moves data from a layout std-toolkit no longer writes. Each
release that needs one has a folder, named after it. A migration copies what it
needs of the old layout and imports nothing that may change. To drop one, delete
its folder and its line in `index.ts`. The entry points stay, and do nothing when
there is none.

A SQLite migration runs after the table exists and before the check, so the check
compares with what was moved. An IndexedDB one only says which version changes it
needs; the setup makes them with its own, since each version change closes every
other tab's connection.

`2026-11-stored-contract` is the one there is. Before it, snapshots were kept
beside the tables, in `_std_contract`:

- In SQLite, `_std_contract` had one row per table, its name compared without
  regard to case, as SQLite does. The migration moves the row into the table,
  then deletes the row, and `_std_contract` once it is empty. The row goes last,
  so a stopped run is finished by the next. A row that does not read is deleted
  with a warning. Another setup may drop `_std_contract` at any moment: a failure
  once it is gone means there was nothing left to do.
- In IndexedDB, the `_std_contract` store is deleted and nothing is moved. Every
  IndexedDB table was disposable then. A table's own store may not have that
  name, since it would be deleted.
- In Alchemy, two resource types from that time stay registered, so Alchemy can
  delete the ones a stage still remembers. They held only a copy.
