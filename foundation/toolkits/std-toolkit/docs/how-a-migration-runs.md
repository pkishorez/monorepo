# How a migration runs

A table has a version: `StdTable.define('app', 'v2')`, or v1 when it names none.
A **step** says what the rows of one version become in the next. How an app writes
one is in the [skill](../SKILL.md#5-a-new-version-of-the-table). This page says
what setup does with it, and why it can stop at any moment and lose nothing. The
decision is [ADR 0021](./adr/0021-tables-reindex-themselves-and-have-versions.md).

The code is `src/db/migrations`, and no database has any of its own.

## Two versions in one table

Every version of a table is kept in the one physical table. A version after v1
has its number before each partition key, of the table and of its global indexes,
and before the entity's name:

```
pk                 sk    _e            GSI1PK
User#blue          u1    User          User#ana
__v2#User#blue     u1    __v2#User     __v2#User#ana
```

v1 has no prefix, so a table that never needs a second version pays nothing, and
one from before versions is already v1. Names that start with `__` have always been
std-toolkit's own, so code of v1 skips v2's rows, and never deletes one.

The prefix is put on and taken off in one place, `shared/versions/prefix.ts`,
between a table's code and its database. Neither knows of it.

The keys' and indexes' names are the physical table's, so every version shares
them. A later version may add an index and never leaves one out.

## Which version is live

Each run stores one row, `__migration`, by its number:

```
000001        done      from -   to v1        (a new table)
000002        running   from v1  to v3        aliveAt, counts
000002/v2/0   done      part 1 of v1 → v2     read 450, wrote 450, failed 0
000002/v3/0   running   part 1 of v2 → v3
```

The live version is where the last run that is `done` ended. With no such run, a
table that has rows is on v1, and an empty one on none. So marking a run `done` is
the one write that switches the table over. Nothing else says so, and there is
nothing to keep in step with it.

The rows of a run's parts are for people: the log of a deploy prints the same
counts, about every five seconds.

## A run

1. Find the live version. Load the steps from there, and check that each ends on
   the table the next one starts from, by their snapshots.
2. Store the run. This is also the lock.
3. Prepare the live version with its own code, so its rows read and its indexes
   work.
4. Delete every row that is not of the live version: what a failed run left, and
   the version before the live one.
5. For each step: prepare the new version, move the rows, then delete the version
   between, unless it is the live one.
6. Mark the run `done`.

The live version's rows are read and never written. That holds for the mapping
too: it is given the old table with every write turned into an error. So a run
that stops or fails changes nothing an app can see, and the next one starts over
from clean rows. It does not go on from where it was: the mapping may have been
fixed since, and rows of both would be mixed.

A subscription belongs to one version, and a move tells no subscriber. So a
program that was running on the old version has to start again to see the new one.

The old version stays after the switch, until the next migration. The release
before can be brought back, without what was saved since.

## Moving a row

A page of rows is read, mapped ten at a time, and written.

- A new row is written only when there is none, or when what is there has the same
  value. That is how two users give one team, and why a team with two different
  names is an error: which one won would hang on the order they were read in.
- A kept row keeps its `_u`, and a kept row that was deleted stays deleted. A row a
  mapping made is new, so it gets a `_u` of its own. A copy on a device therefore
  takes it as changed.
- A deleted row is not given to a mapping function, so none comes back to life.
- A row that fails is counted and the rest go on, so one run shows every problem.
  It keeps the first ten.

## One run at a time

A run says it is alive every 15 seconds. Another setup refuses with
`already-running` until a minute has passed with nothing heard. Then it marks that
run as failed and starts its own. Every write to the run's row holds only while it
is as this run left it, so a run that was only asleep finds out and stops. It
writes and deletes no row of the table either once 45 seconds have passed since it
last said it is alive.

A run also starts only from the version it planned from. When another setup moved
the table meanwhile, it is refused before it prepares or deletes anything.

In a browser, tabs take turns before they get here, so none is refused.

## Parts

DynamoDB can read a table in several parts at once, each a segment of the scan.
`parts` says how many, and it is one when left out. The other databases use one. They
have no such scan, and a Durable Object or a file has one writer anyway.

## Disposable tables

There is nothing to move: a disposable table on another version, older or newer,
is wiped. One that was persistent is refused, as always.

## Before a deploy

`checkTable` runs the same look without a write: is the live version one we have a
step from, and would its own rows be refused? DynamoDB's deploy asks it before
Alchemy changes the table.
