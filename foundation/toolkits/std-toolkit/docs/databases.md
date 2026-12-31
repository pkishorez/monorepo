# What each database needs

Every database answers the same few calls. Where one has a limit or a habit that
the code must work around, it is written here. How each one is set up is in
[How a table checks itself](./how-a-table-checks-itself.md).

## DynamoDB

- **Reading what was just written.** A read can be asked to see every write
  before it. DynamoDB can do that on the table and on a local secondary index,
  and refuses it on a global one.
- **A refused batch.** DynamoDB judges every item, so a refusal says what
  happened to each one. A refused condition is told as a condition, as in every
  other database. Anything else is told in DynamoDB's own words.
- **At most 100 operations in a batch.** Memory and SQLite hold to it too, so a
  batch that works in a test works in production.
- **A scan has segments.** The other databases answer the first one and give an
  empty page for the rest, so reading them side by side never shows a row twice.
- **The table's description** lists local secondary indexes in an order of its
  own. A missing key reads as an empty name, which matches nothing the code
  declares.
- **Loading the AWS providers takes seconds.** They load only when a DynamoDB
  table is deployed.

The types of DynamoDB's API are generated from AWS's model by
`pnpm generate:dynamodb`, which fetches it and writes
`src/db/dynamodb/shared/client/generated/`.

## SQLite

- **Counting changed rows** is how a condition is judged. A check with nothing to
  write updates a row to itself, so the count still says whether the condition
  held.
- **A plain upsert would bring back a row** deleted since it was read. A write
  that expects a row therefore checks that it exists.

### D1

- **The count includes writes made by triggers.** So SQLite's own `changes()` is
  read in the same batch, and belongs to one statement.
- **A batch commits before the code sees its counts.** So the check is a
  statement inside the batch: when a count is wrong, it reads an invalid JSON
  path on purpose, which raises an error and undoes the batch. `CASE` runs only
  the branch it picks, so a right count raises nothing.
  See [ADR 0007](../src/db/docs/adr/0007-d1-asserts-conditions-inside-batches.md).
- **`alchemy dev` starts a process for each query** over one file, and two at
  once lock each other out. The deploy sends one at a time.
- The types take D1's statement from the binding they are given, so an app may
  use any version of Cloudflare's types.

### Durable Objects

Run `setup` in the constructor, inside `ctx.blockConcurrencyWhile`, so no request
reaches the object before its table is ready. The type of `ctx.storage` is kept
wide, because workerd's rows may hold an `ArrayBuffer`; each row is narrowed as
it is read.

### SQLite in a browser (OPFS)

Only one worker may hold SQLite's files in OPFS, so the pages of an origin share
one, through a pool:

1. Every page on screen that uses the pool asks for a Web Lock, and waits in
   line.
2. The page that gets it leads: it starts the worker and answers the others.
3. Any other page sends what it asks over a BroadcastChannel. When a page starts
   to lead, every page sends again what has no answer yet.

A page that closes lets go of the lock. So does a page that leaves the screen: it
finishes what it was asked, stops its worker, and waits in line again when it is
back. A browser may freeze a hidden page, which would then hold the lock and
answer no one.

Everything a page asks is whole: several statements are one transaction, never a
`BEGIN` on its own. So nothing is split between two leaders. When a leader goes
before its answer arrives, the next one is asked again. A write says how many
rows it expects to change, so the second try fails instead of writing twice.

The worker uses SQLite's "opfs-sahpool" file system, which needs a dedicated
worker but no cross-origin isolation.

- The page before it may not have let its files go yet, so opening is tried again
  for a while.
- Each file takes one slot, and its journal another during a write, so the pool
  grows before it is full. Growing waits, so asks are answered one at a time, in
  order.
- SQLite keeps a file under its path written as a URI: `replica/todos·mac` is
  kept as `/replica/todos%C2%B7mac`. Names are read back from that. Deleting a
  file deletes every kept path that reads back as it, or as its journal.

iOS drops an embedded frame's IndexedDB on every launch, and keeps its OPFS
files. That is why a copy of a Backend's data can be kept here.

## IndexedDB

- **A version change closes every connection**, in this tab and in others.
  Whatever was running on a closed one had done nothing, so it runs once more on
  a new one.
- **A connection that is still opening** can block a version change for a moment.
  Opening therefore waits three seconds before it gives up. Only a tab that never
  lets go makes it fail.
- **Another tab may have made the change already.** So changes are made one at a
  time, each only while the open database still needs it. A whole setup runs in
  one tab at a time too, under a Web Lock, where the browser has them.
- **A delete can be blocked** by a tab that runs an older build. It then fails
  instead of waiting, and the browser still deletes the database once that tab
  lets go.

## Memory

A table lives as long as its layer, and everything given that layer shares its
rows. Call `Memory.layer` again for an empty table.

## Many databases in one app

An app may keep several databases on a device, such as one per account. They are
listed once, as a tree (`IDB.under`, `OpfsSQLite.under`). Names are made from that
list: `connect:device`, `connect:account:<id>:saved`. So nobody writes one by
hand, and code for one account gets only that account's.

- `keep` is told what to keep and deletes the rest, so a database nobody
  remembers still goes.
- `tidy` deletes, at the start, names the list no longer has.
- `fresh` deletes everything first. It is for tests.
- What follows a `/` belongs to the name before it. Code may name its own
  databases there, with any `:` it likes, and `keep` and `tidy` leave them.
- One database that cannot be deleted does not stop the others. Each is tried,
  then the first failure is told.
