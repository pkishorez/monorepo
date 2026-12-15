# Replica

Replica keeps local copies of the Backend on the device and keeps them fresh,
for Kabuki apps: an Actor reads them through its `data`, as TanStack DB live
queries, so time travel and the Inspector see every value it read. Every edge
it shares with a Backend or a Store carries [[core]] **Entities**.

## Language

### Shapes

**Replica**:
One domain's local copy of the Backend: a Key, a Gate, a GC Time and a set
of Collections, with one responsibility, like one single-table database. It
is a Capability of its own: an Actor that reads it requires it, and
`Replicas.layer` binds it to a Store.
_Avoid_: Mirror, Dataset.

**Key**:
What tells one Instance of a Replica from another, such as an account id. A
Replica without a Key has exactly one Instance.
_Avoid_: Owner, Scope, Tenant.

**Instance**:
One Replica for one Key, such as `pocket·acct-42`: one database in the
Store, shown through one TanStack DB Collection per Collection. It is made
the first time `at` asks for it, and closes once nothing reads it for its
GC Time, or when the Store removes it: a Read of it then fails, and the
next one reads a new Instance. Its stored data is named by Replica and Key,
never by a place in the tree.
_Avoid_: Replica Instance, current instance.

**Collection**:
One kind of record in a Replica, one entity of the Instance's StdTable. In
an Instance it shows what the Store holds of the scopes open in this tab,
plus Optimistic Changes on top. A Collection with no Strategy is local: its
rows come only from Mutations.

**Window**:
The records of one Collection whose `by` field reads one value, such as the
entries of wallet 7. A Read whose `where` filters on that field opens it:
its rows are read from the Store into the Collection, and its Strategy runs.
Its records stay in the Store after it closes.
_Avoid_: Partition (a [[db]] word for a physical slice of a table).

**Scope**:
What one cursor row covers: a whole Collection, or one Window of it. Each
keeps its own cursor and its own lock.
_Avoid_: Subset, Session.

### Syncing

**Strategy**:
How one Scope reads the Backend for one Key, resuming from its saved
cursor. It yields Entities in encoded form and never touches the Store.
_Avoid_: Source, Feed, Reader.

**Whole List**:
A Strategy for a Backend that answers with every row each time and keeps no
cursor of its own. It remembers each row it last kept, writes only the rows
new or different since, and writes a row gone from the list as deleted. An
equal list writes nothing.
_Avoid_: Snapshot, Full Sync, Diff.

**Gate**:
Whether an Instance may fetch now, decided per Key. While it is closed the
Instance stays readable and no Strategy runs.
_Avoid_: Guard, Condition.

**GC Time**:
How long an Instance, a Window, or a Read runs on once nothing uses it.
Its stored records stay.
_Avoid_: Linger, keep-alive.

**Settle Window**:
How long, back from the newest change read, a Backend may take to make a
write readable. A Strategy that honors it re-reads that stretch each time.
_Avoid_: Cadence Repair, lookback.

**Store**:
Where Instances are kept on this device (IndexedDB, SQLite files in a
browser's OPFS, memory): the only truth
there, one database per Instance. It hears every write in every tab, gives
one lock per Scope so one tab fetches it, and lists, removes and prunes
Instances. A group of Replicas shares one Store; an app may keep one Store
per Account.
_Avoid_: Sync Store, cache, persistence.

**Prune**:
A Store told the whole list of what it keeps, Replicas and the Keys of each,
deleting every other Instance it holds. What it keeps is declared, never what
it drops, so a Replica renamed or a Key gone is deleted without anyone
naming it.
_Avoid_: retire, garbage-collect, cleanup, sweep.

### Reading and writing

**Read**:
A named TanStack DB live query over the Collections of any Instances, joins
included, shared by every Actor that reads it with the same args. An Actor
reads it through a `data` entry, as a `QueryResult` of its rows.
_Avoid_: Query, selector.

**QueryResult**:
What a reader of a Read is set, TanStack Query's status and fetch status in
one union: `Pending`, no rows yet; `Success`, its value, when it arrived, and
whether it is loading again behind it or stale; `Failure`, its error, the
last value if any, whether it is trying again, and how many tries in a row
failed. It has a Schema, `QueryResult.schema`, so a Snapshot keeps it.

**Never Synced**:
A Scope whose Strategy has never answered on this device: the Store holds
no cursor for it. A Read with no rows and a Scope Never Synced is
**Pending**: its empty answer is not known yet. Once the Scope has answered,
even with nothing, what the Store holds is what was last synced.
_Avoid_: Empty, Unloaded, First Load.

**Stale**:
A Read with a Scope that has not answered since this tab opened it, unless
another tab fetches it: what it shows may be old. It shows anyway, and is
fetching only while its Gate is open or another tab fetches it.
_Avoid_: Caught Up, Settled, Loading.

**Mutation**:
A named write, as an Effect: Optimistic Changes now, then the Backend, then
what it kept put into the Store and shown before the changes go. A failure
anywhere rolls every change back; a write that lost a race with another
writer is tried again, and an Entity newer than the app knows is left out.
_Avoid_: Action, insert/update/delete handler.

**Optimistic Change**:
A change a Mutation makes to Collections before the Backend answers. It is
never stored.
