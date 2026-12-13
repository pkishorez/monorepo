# Inside core

Why core is written the way it is, part by part. What core is for is in
[story.md](story.md); how the History works is in [history.md](history.md),
and reading from outside is in [data.md](data.md). The words are in
[CONTEXT.md](../CONTEXT.md).

## Actor

**Two descriptions of one Actor.** The Definition is what the engine runs:
the Shape and the Build as one tree, linked by Children. The Blueprint is the
same Actor as plain data, for tools. Only Kabuki reads `actor.definition`. It
is marked `@internal`, which leaves it out of the published types, so code
outside can only read the Blueprint.

**A Blueprint may loop.** An Actor can be its own Child, as a folder in a
folder is. So a Blueprint is made the first time it is read and kept, and it
is kept before its levels are made: the Child then finds the one being made
rather than making it again for ever.

**A Command is plain data.** An Update returns `{ name, args }`, which a test
can compare without running anything. The Effect hangs off a hidden key, so it
never shows in a comparison, and an object written by hand as `{ name, run }`
is not a Command. Its args are checked when the Runtime runs it, not in the
Update: a mismatch is a defect, reported as any failed Command is.

**Some mistakes are only caught when the Actor is built.** An Update that
destructures its Message hides the whole `on` from type inference, so an
Update for a Message that does not exist would pass. `build` checks the names
once and warns.

**The Layer a level Provides must build exactly what it names.** Effect lets a
Layer that builds more pass for one that builds less, so the types check both
ways. At run time only the Capabilities named reach below, whatever else the
Layer builds.

**A Child is made with `Actor.child`, never by hand.** It carries a key that
only `Actor.child` sets, because a Child written by hand would skip every
check on its Input, its Props and what it Emits. A Child made away from any
level is typed by nothing, so one that Emits fits no parent.

### The types are kept small on purpose

An Actor's type keeps only what Views and code outside the tree read: each
Child's Actor and kind, and each Operation's args and answer. Keeping the
behavior as written would keep every function's type and, through each Child,
its whole subtree. TypeScript would then print it again in every hover, error
and declaration file that names the Actor, growing with each level of
Children.

For the same reason those maps are written in place instead of being given a
name. A named one is printed as an alias of the whole behavior; one written in
place is printed as its plain shape, and can still be indexed while its
arguments are generic. Tidying them into a named type makes both worse.

`Instance<A>` decides whether `A` is a known Actor from `A` alone, so that an
Instance of one Actor is also an Instance of any Actor, which is how tools
read it.

## Snapshot

**Nothing off the path changes.** Playing a Message makes new objects only
from the Instance it was for up to the root. Every other Instance stays the
same object. That is what makes the rest cheap: comparing two Snapshots, the
live tree and the Views all skip a part that is the same object in both.

**One Message, in order.** `next` finds the Instance, checks the Message, runs
the Update, checks what it gave, replaces the Instance, and turns what it
Emitted into the parent's Messages. Anything that does not match its Schema
throws before anything has changed. A value a read set goes the same way but
runs no Update.

**Children are worked out, not kept.** The parent's data says which Children
exist, by key, the same way it says which Workers run. A new State starts with
none of the Children it writes; those written at the top last as long as their
Condition does. Every Child kept is handed its Props again after each change,
and its own Children follow in turn.

**Finding one Child in a long list.** Each `each` list has an index by the
last part of its Children's Addresses. A list never changes, so its index is
never out of date. Replacing an Instance keeps it at the same Address in the
same place, so the new list keeps the old list's index too.

**A saved Snapshot says its version.** One saved before Instances kept `data`
is refused, rather than read wrongly.

### Addresses

An Address is one path from the root:

```text
App                                the root
App/Inside:downloads#2             the second `downloads` App has Invoked while Inside
App/Inside:downloads#2/files[3]#1  the first `files` with key `3` under that
```

Each part is the State the Child is written in, if any, its slot, its key if
it has one, and how many times its parent has Invoked that slot and key. The
same Messages so always give the same Addresses, and an Instance Invoked again
gets a new one: a late answer for the old one never reaches the new.

Without keys and counts an Address is a place in the root's Blueprint:
`App/Inside:downloads/files`. A `/` in a key is written `%2F`, so the last `/`
is always where the parent's Address ends. Addresses are read from the end,
since the root's name may hold a `/` itself.

## Runtime

**One Mailbox.** A Message is played before `send` returns, unless another is
being played, as when a Worker Sends while it starts. Then it waits its turn,
so every Message sees a settled app and Times only grow. Four things follow:

- What an Update Emits is played next, before anything already waiting, and at
  the Time of the Message that caused it. A whole chain happens at one Time.
- Following a Snapshot waits its turn too, so it never lands in the middle of
  a Message.
- A value a read set is dropped when its turn comes if the read has stopped
  since. One that is the value already kept makes no entry.
- Subscribers are told once the queue is empty: many Messages, one render.

When a Message throws, the rest of the queue is still played, and then the
`send` that drained it throws.

**`until` listens twice.** It checks after every Message, because a State one
Message enters may be left by the next before subscribers are told. It also
subscribes, to learn that the Runtime was let go, which no Message says.

**One `self` for all of an Instance's own work.** A Worker, a Provide and an
Operation hold the same `self`: its `send` says what became of the Message,
and its `until` reads `changes`, so it never misses a State. A Worker that
Sends as it starts usually hears `queued`, since it starts while the Message
that started it is played. Only an Operation's Sends are marked as its own in
the History. `until` has no timeout of its own: `Effect.timeout` runs on the
Clock the Runtime was made with, so a TestClock moves it too.

**A keyed Child is found by its key** with `child(slot, key)`, a walk of the
slot's list, read fresh each time. An Address cannot be built from a key
alone, since it carries how many times the slot was Invoked.

**Stopping is at once; finishing is not.** A stopped Runtime refuses Messages
straight away, while its Workers' finalizers may still run. Starting again
waits for those. When nothing is still stopping it starts at once, so no
Message is refused in between. Work that starts as the tree follows a Message
may itself stop the Runtime. The Commands that Message asked for are then
lost, as they are at any stop.

**The app's Layer is built once,** the first time the Runtime runs, and lives
until `dispose`, however often the Runtime stops and starts.

### What one Instance runs

```text
Instance                lives as long as the Instance
├── what it Provides
├── its reads           one per data entry, for the key its args give
├── its Workers         each for as long as its Condition holds
├── its Children        those written at the top
└── its current State   lives as long as the Instance is in it
    ├── what the State Provides
    └── its Children    those written in the State
```

Each line is an Effect Scope inside the one above, so leaving a State or
stopping an Instance ends everything under it, Children first.

- **A Provide that fails to build** leaves whatever waits for it below
  waiting. The failure is in the Work report.
- **A Command** is listed as running from the moment it is asked for, before
  it starts, so `settled` never says yes too early. Nothing stops one but its
  Instance stopping.
- **An Operation** runs in the asker's own fiber. When its Instance stops it
  is cancelled before any Scope closes, so its asker learns `Stopped` before
  any finalizer runs. One asked while the Capabilities above are still being
  built is cancelled the same way.
- **A read** starts at once, so one that answers at once lands together with
  the Message that started it.

**Being stopped is not a failure.** In effect 4.0.0, a Stream of a
`SubscriptionRef`'s changes that is interrupted ends in `Done` rather than in
an interrupt, so both count as being stopped.

**Settled** means no Command running, nothing being built, and no Worker or
read waiting. An empty Mailbox would not do as a test: it is always empty by
the time a `send` returns, and a Worker may Send whenever it likes.

## History

**Histories share their entries.** Growing a History does not copy it. The
newest History on a list of entries adds to that list; growing an older one
copies the list first. Neither ever sees the other's entries.

**Replay remembers Snapshots by entry.** An entry never changes, so neither
does the Snapshot after it. Snapshots next to each other share every Instance
that did not change, so remembering each one costs little.

**Replay yields to the page** every few milliseconds, so a long History never
freezes it.

**Two ways to read an old History.** Entries that no longer fit the code are
kept as they were saved, warned of once and skipped. With `'fail'` the first
one throws, so that a server never carries on from less than it saved. A
Message for an Instance that is gone, in a slot the code still has, is not a
misfit: it was dropped when it was live, and is dropped again. While every
Branch is checked this way, a Snapshot is let go once the last entry that
grows from it is played.

**Ids do not start at 0** once a History is compacted. They only rise.
