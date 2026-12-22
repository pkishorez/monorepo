# Inside core

Why core is written the way it is, part by part. What core is for is in
[story.md](story.md); how Replay and recording work is in
[replay.md](replay.md), and reading from outside is in [data.md](data.md). The words are in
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

**Plain data, read when asked.** A Snapshot is each Instance's `_tag`, `path`,
`key`, `actor`, `state`, `model`, `props`, `data` and `children`, and the
app's Time. A Runtime builds one from its live Instances only when
`runtime.snapshot` is read. Each live Instance keeps the one it last gave and
forgets it when it changes, telling its parent to forget its own. So two
Snapshots read around one Message share every Instance it did not change,
and comparing them walks only the path it changed.

**Children are worked out, not kept.** The parent's data says which Children
exist, by key, the same way it says which Workers run. A new State starts with
none of the Children it writes; those written at the top last as long as their
Condition does. Every Child kept is handed its Props again after each change,
and its own Children follow in turn. Plain Props are compared field by field, so
a Child whose fields are all the same is passed over, whatever made the object.

**A saved Snapshot says its version.** One saved before Instances kept `data`
is refused, rather than read wrongly.

### Paths

A Path is one path from the root:

```text
App                           the root
App/Inside:downloads          the `downloads` App holds while Inside
App/Inside:downloads/files[3] the `files` with key `3` under that
```

Each part is the State the Child is written in, if any, its slot, and its key
if it has one. It is fixed when an Instance is made. A Child made again, a new
key or the same `while` holding again, has the Path of the one before it; the
old Instance object is stopped, so a Message to it is dropped. Code that
holds an Instance needs no Path: the log, tools and `runtime.at(path)` use it.

Without keys a Path is a place in the root's Blueprint:
`App/Inside:downloads/files`. A `/` in a key is written `%2F`, so the last `/`
is always where the parent's Path ends. Paths are read from the end, since the
root's name may hold a `/` itself.

## Runtime

**A Message goes to its Instance.** Each live Instance holds its own Model,
State, Props, data and Children. A Message is handed to the Instance itself,
by reference: it is checked, the Update runs, what it changed is checked, and
only then is anything written. The Instance brings its own Children in line,
its Workers and reads follow its new data, and it tells its own subscribers.
Nothing else in the tree is visited, and a failed check changes nothing.

**A check has a short way.** Plain structs, lists, unions and single values
are first compared by hand, field by field. A pass there is final. Anything
else goes to the Schema itself, which alone decides and words the error. In a
union, the value being replaced says which fields can be skipped only when
every other member is `null` or `undefined`, since it may have matched
another one.

**An Instance's work is made when first needed.** One with Workers, data or
`provides` gets it as it starts, any other at its first Command or Operation.
It runs in the parent's State for a Child written in a State, and in the
parent itself for any other.

**A Snapshot is kept until something in it changes.** An Instance without one
has no ancestor with one, so a change stops climbing there. That is why a
Child made while running starts without one.

**One Mailbox.** A Message is played before `send` returns, unless another is
being played, as when a Worker Sends while it starts. Then it waits its turn,
so every Message sees a settled app and Times only grow. Four things follow:

- What an Update Emits is played next, before anything already waiting, and at
  the Time of the Message that caused it. A whole chain happens at one Time.
- Restoring a Snapshot waits its turn too, so it never lands in the middle of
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
and its `until` is checked at every change, so it never misses a State. It
goes on inside the change that passed, before its Instance can stop. A reader
of `changes` is woken by its Queue just after. A Worker that
Sends as it starts usually hears `queued`, since it starts while the Message
that started it is played. Only an Operation's Sends are marked as its own in
the log. `until` has no timeout of its own: `Effect.timeout` runs on the
Clock the Runtime was made with, so a TestClock moves it too.

**A keyed Child is found by its key** with `child(slot, key)`, through an
index of the slot's list by Path, made the first time it is asked and let go
when the list changes.

**Two modes, one engine.** A Runtime in `mode: 'snapshot'` builds the same
Instances with no Layer, and runs no Worker, read, Provide or Command. It
draws a past Snapshot, a page on a server, or a preview, and `apply` plays one
entry on it with no Emit Sent, since an Emit is in the log as its own entry.
Replay is that, so a Message played live and in Replay cannot differ.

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
- **An Operation** runs in the asker's own fiber, and one that streams in a
  fiber of the asker's Scope, which gives the next value once the last one is
  taken. When its Instance stops it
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
