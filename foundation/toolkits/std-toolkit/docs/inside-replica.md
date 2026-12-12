# Inside Replica

How a Replica shows rows, keeps them fresh, and shares them between tabs. The
[guide](./replica-guide.md) says how to use one, and the
[glossary](../src/replica/CONTEXT.md) what each word means. The decisions are in
[src/replica/docs/adr](../src/replica/docs/adr/).

## From a Layer to an open database

`Replicas.layer` binds Replicas to a Store for as long as its Layer lives. A
remount builds the next Layer before the last one is gone, so bindings lie on top
of each other: the newest is used, and the one before comes back when it goes.

`at` opens an Instance the first time it is asked for: one database in the Store,
named `<store>/<replica>·<key>`, with one TanStack DB Collection per Collection.
It closes when nothing reads it and no Mutation holds it for its GC Time, or at
once when the Store removes it. Whoever reads it is told.

In the database, each Collection is an entity of its own ESchema, and each scope's
cursor is a row. A Collection with `by` has an index on that field, such as
`byWalletId`. The table is `disposable`: it is a copy, so a change it cannot take
wipes it, and the data is fetched again.

## Which rows are loaded

A query's `where` says what to load. An `eq` on the `by` field opens one Window,
an `inArray` one for each value, and anything else the whole Collection, such as
an `or`, which TanStack DB cannot take apart. Once no query reads a scope, its
rows leave the Collection after the GC Time, never the Store.

TanStack DB asks for a query's scopes while the query is being made, in the same
call. So a Read makes and loads its query in one step, and knows every scope it
opened.

A Read is shared by everyone who asks with the same name and arguments, until
nobody has read it for the GC Time. A Replica bound again never meets the last
binding's queries. When an Instance it read closes, the next reader opens a new
one. A timer cannot wait longer than 2^31 - 1 milliseconds, so a longer GC Time
keeps it for good.

## Which row wins

Every write to the database is heard in this tab and in the others, and shown when
its scope is open here:

- The newer `_u` wins.
- A row that is deleted, or moved out of every open scope, leaves the Collection.
- A deleted row never comes back. A read can start before a delete is saved and
  end after it is heard, so each scope remembers the deletes it heard and refuses
  any row that is not newer.

A tab that was hidden may have missed a write, so it reads its scopes again when it
is shown. A row that the read no longer returns, and that nothing changed since,
left while nobody heard, so it goes.

When a scope cannot be read from the Store, its Reads say why, and the next open
tries again.

## Keeping a scope fresh

One tab fetches a scope at a time. It holds the scope's Web Lock, and the others
wait, knowing that another tab fetches. When its Gate closes it lets go, so a tab
that still needs the scope takes over. A browser without locks or channels goes
without: every tab fetches, or no tab hears the others.

The lock is first asked for without waiting. A free one is held from that moment,
so no tab can take it between asking and holding. Only when another tab has it is
the tab told so, and then it waits. A wait can last forever, so it can be
interrupted.

Each answer of a Strategy is saved in one go: its Entities, then the cursor, at
most 100 operations a time, with the cursor in the last. So:

- The first answer saves the cursor even when it has nothing new. That is how a
  scope stops being "never synced".
- A cursor's `_u` is always newer than the stored one, even when the device's
  clock went back.
- A save that loses to another writer is tried again, and the newer `_u` wins.
- A saved cursor that does not fit starts over, and so does one that another
  Strategy saved.

A failure is written beside the cursor, and the scope tries again from there,
waiting longer each time. An Entity from a newer app is left out, the cursor does
not pass it, and the scope stops until a reload. `OnOutdated` runs just before, so
keep it quick.

## Strategies

A Strategy never touches the Store. It gives Entities as the Backend sent them, and
the cursor that follows. Cursors hold Entities in that same form, so they need no
migration.

- Two changes may have the same `_u`. The one read last is the cursor, and reading
  goes on after it.
- A Backend that includes the cursor sends its last page for ever. Reading stops
  when the cursor stops moving.
- A feed with nothing to replay says so with an empty answer. Otherwise nobody
  would know that the Backend answered.
- The Settle Window is remembered across pages, so pages shorter than the window
  still settle. An Entity whose `_u` is not a time settles at once.

`newToOld` keeps the stretches it has read. It starts with the newest page, walks
back until it meets the stretch below, then goes on from the bottom. Two stretches
join only when one is known to reach into the other. Sharing a `_u` is not enough:
something between them may be unread. A stretch changes and is given in one step,
so answers keep their order.

`wholeList` gives only what changed since the last list: rows that are new or
different, and rows that are gone, as deleted with the value they last had. It
remembers every row it kept, so an equal list writes nothing, and a reload compares
with what was last kept.

## Mutations

1. **Change.** `optimistic` changes Collections at once. Every Instance it writes
   stays open until the end.
2. **Run.** `run` writes to the Backend, which answers the Entities it kept.
3. **Keep.** Each one is saved and shown before the optimistic change goes, so no
   row flickers back. It belongs to the Instance that shows its row, or else to the
   first that holds its kind. An answer may hold an item twice; the newest is kept.

A failure anywhere undoes the change. With no optimistic change there is nothing to
wait for, and the write runs on its own.

## The Store

A Store keeps one database per Instance and hides how tabs share them.

- **Remove** tells everyone who has the Instance open, here and in other tabs, to
  close it, then deletes it. IndexedDB connections close themselves when a delete
  asks for it, so the delete goes through.
- **Prune** is told the whole list to keep and removes every other Instance, so a
  Replica that was renamed goes too. One that cannot be removed does not stop the
  rest.
- It lists everything under its name and a `/`. So no other Store's name may start
  that way.
- A write that is saved as its Instance closes is not a failure. Nobody is told.
- In Node, an open BroadcastChannel keeps the process alive, so one that sends is
  closed at once (what was sent still arrives), and one that listens is told not to
  hold the process.

`MemoryStore` is shared by every app given the same one, as tabs share IndexedDB,
so a test can run two tabs side by side. `SqliteStore` sets a table up the first
time it is used, as IndexedDB does, so opening an Instance is immediate.

## Types

`~needs` on a Replica is a type and nothing else: what its Gate and Strategies need
from the app. `Replica.read`'s type is written out so that TypeScript can name it
in the packages that use it.
