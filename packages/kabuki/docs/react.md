# Inside react

Why the react layer is written the way it is. What an app writes is in the
[README](../README.md), and how the app's History is kept, Seeked and Forked
is in [history.md](history.md). The layer draws; it decides nothing.

## A View draws again only when its own Instance changes

**What a View reads stays the same object** while its Instance's Model, State,
Props, data and set of Children stay the same. Each new Snapshot is compared
with the one before, skipping every part that is the same object in both, and
only the Views at an Address that changed, came or went are told. The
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

A new Instance in the same place, as a Child with a new key, is drawn afresh.
No React state carries over from the one before.

## The app

**One Runtime, however often React mounts.** The first mount makes the Runtime
from the Snapshot at the History's Head; the last unmount lets it go and leaves
the History behind. The Runtime is made stopped, followed, then started, so no
entry is missed.

**A hot reload keeps the History.** It is kept on `globalThis` under the app's
name, outside the module, so the next mount of an app with that name replays it
with the new code. A History whose start no longer fits the new code is warned
of and left behind. Nothing is ever written there on a server, where nothing
mounts.

**The first drawing suspends only for a long History.** The start, or one entry
after it, is drawn at once. A longer one is replayed without blocking the page
while React shows the fallback. React wants a drawing that suspended to call
`use` again, so it is called on every draw, also once the replay is done. The
promise carries the `status` and `value` React looks for, so a settled one
does not suspend, on a server or in a browser.

**A saved History given as a prop** is drawn on its own until the app has one,
so a server can draw each request's without them mixing. The first mount takes
it as the app's, and reads it once.

**A Capability the Layer leaves out** is a type error on `View.app`: it then
asks for one more argument, whose type names what is missing.

### Reopening

`reopen` opens the app as if the page were loaded again, and a Story uses it
between plays. `startOver` keeps the services; `reopen` builds them anew.

1. The Runtime is let go, and its Layer with it. The Attachments stay.
2. The Layer is built again, with `provide`'s services beside what it needs.
   `reopen` builds it, not the new Runtime, so that `before` can run on it
   before the app starts.
3. `before` runs.
4. A new Runtime is made from init, with the root's Input read again and a new
   History. It runs, unless `running` is `false`.

It gives the new Runtime, and subscribers are told: whoever holds the last one
reads `runtime` again. If `before` fails, so does the reopen, but the app is
opened all the same. If the Layer cannot be built, the app opens again on its
own Layer, so it keeps a Runtime and the next reopen is not refused as
unmounted. Reopens asked for together run one after another, so the last one
asked is the app's. One the app is unmounted during fails, and lets go of what
it built.

## Lazy Views

Only the View is loaded late, never its Actor. Replaying a History and loading
a Snapshot need every Actor's Schemas and Updates, so they must always be
there.

A lazy View already loaded is drawn directly, without `React.lazy`, so one
preloaded before the page hydrates never suspends. Each one a server draws is
reported by its `id`, so the page can name the code the browser should preload.
A lazy View can also be found by its Actor, so that the Router can load a
page's code while it loads the page's data.
