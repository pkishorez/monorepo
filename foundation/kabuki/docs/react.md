# Inside the app and React's renderer

Why `src/shared/app` and `src/renderers/react/view` are written the way they
are: what is true of every renderer is in the first, and React's own in the
second. What an app writes is in the
[README](../README.md), and how a past Snapshot is replayed and drawn is in
[replay.md](replay.md). The renderer draws; it decides nothing.

## A View draws again only when its own Instance changes

**A View subscribes to its own Instance alone.** A Message goes straight to
its Instance, and only that Instance tells its subscribers, so only its View
draws again. Of its Instance, a View follows only the fields it read from
`self`: a list's View that reads `children` alone is not drawn, and its list not
walked, because the Model changed. A field first read in an event handler is
read as it is then, unless what was drawn is already out of date: then it is as
it was with that, so `_tag` and `state` never disagree. A Child's own Model or
Props are read with `useChild`, never through `children`, which does not say
when they change. What a View reads stays the same object while its Instance's
Model, State, Props, data and set of Children stay the same. The
Children handed to a View stay the same object too, so a memoized component or
a `useMemo` given them sees no change. `useChild` and `useChildren` keep what
a selector picked per Child, so a Child that did not change is not picked from
again.

**`style` is compared by its values.** `motion.create` hands a View a new
`style` object on every render, with the same values in it. Compared as an
object, every animated View would draw every time.

**A View outlives its Instance.** Once the Instance stops, its View keeps
drawing the last data it had, so an exit animation has something to show, or
a page can stay until the next is ready. What it read of its Children stays as
last read as well. That last data is written to a ref during render, which
React usually warns against. Here it is safe: it only ever holds what the store
gave, so a render React throws away cannot leave it wrong.

A View's React key is its Instance object. A Child made again under the same
Path is a new Instance, so it is drawn afresh: no React state carries over
from the one before.

**A Snapshot is drawn through a Runtime in `mode: 'snapshot'`.** Its
Instances never change and nothing can be Sent to them, so a View draws a
live app and a past Snapshot with the same code. Only an app told
`seek(snapshot, { answers: true })` plays what is Sent in it, and its Emits, with no
Worker or Command: how component states answer a tap.

## The app

**One Runtime, however often React mounts.** The app is drawn before it runs
from a stopped Runtime; the first mount starts it, and the last unmount lets it
go and leaves the Snapshot it was at behind. The app keeps no History:
whoever wants one, as DevTools' Recorder does, subscribes to the Runtime.

**A hot reload keeps the Snapshot.** It is left in `registry`, kept on
`globalThis` under the app's name, outside the module, so the next mount of an
app with that name carries on from it. When the code changed, it is saved
through the old Actor and loaded through the new; one that no longer fits
starts the app over, with a warning. Nothing is ever written there on a
server, where nothing mounts. `registry.watch` tells a devtool of every app
mounted, now and later.

**A saved Snapshot given as a prop** is drawn on its own until the app has
one, so a server can draw each request's without them mixing. The first mount
takes it as the app's, and reads it once.

**Seeking draws another Runtime.** `seek(snapshot)` draws the Snapshot through
a Runtime in `mode: 'snapshot'` while the app's Runtime runs on; `toHead()`
draws the app's Runtime again. `fork(snapshot)` has the Runtime `restore` it,
then draws the Runtime.

**A Capability the Layer leaves out** is a type error on `View.app`: it then
asks for one more argument, whose type names what is missing.

### Reopening

`reopen` opens the app as if the page were loaded again, and a Flow opens
with it. `startOver` keeps the services; `reopen` builds them anew.

1. The Runtime is let go, and its Layer with it. The Attachments stay.
2. The Layer is built again, with `provide`'s services beside what it needs.
   `reopen` builds it, not the new Runtime, so that `before` can run on it
   before the app starts.
3. `before` runs, on the Layer's services.
4. A new Runtime is made from init, with the root's Input read again. It
   runs, unless `running` is `false`.

Given `alone`, step 4 makes a Runtime of that Actor instead, from the Input
and Props it names, its Emits told to `emitted`, and the app draws it with
the View it names where the root's was. `runtime`, Seeking and start over
are that Actor's until a reopen without `alone` opens the app again. The
renderer only picks the View: `Drawing.view`, when there is one, in place of
the app's. A hot reload meanwhile leaves the app at init, not the Actor.

It gives the new Runtime, and subscribers are told: whoever holds the last one
reads `runtime` again. If `before` fails, so does the reopen, but the app is
opened all the same. If the Layer cannot be built, the app opens again on its
own Layer, so it keeps a Runtime and the next reopen is not refused as
unmounted. Reopens asked for together run one after another, so the last one
asked is the app's. One the app is unmounted during fails, and lets go of what
it built.

## Lazy Views

Only the View is loaded late, never its Actor. Replaying a log and loading
a Snapshot need every Actor's Schemas and Updates, so they must always be
there.

A lazy View already loaded is drawn directly, without `React.lazy`, so one
preloaded before the page hydrates never suspends. Each one a server draws is
reported by its `id`, so the page can name the code the browser should preload.
The Router loads a page's lazy Views while it loads the page's data.
