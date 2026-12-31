# Kabuki

An app is one tree of Actors that lives outside React. Each Actor is a small state machine driven by Messages; Effect runs everything that touches the outside world, and a renderer, such as React's, only draws the tree.

## Language

### The package

**Part**:
One of the five pieces kabuki is learned and taken in, each its own subpath using only the ones below it: core, the Actors and how they run; drawing, by a Renderer; routing, giving them a place in the URL; start, building them into one app, its pages and its App Shell; pwa, making that app installable and offline. Every Part but core has a Shared half and the half of each Renderer. Reads from outside that sync and are kept are Replica's, in `@kestack/replica-toolkit`. An app takes as many as it needs, from the bottom up. Beside them, fake, at `@kestack/kabuki/fake`, is no Part: it uses core alone, fakes the services an app uses, and plays its Scenes.
_Avoid_: layer (that is Effect's Layer), module, package (kabuki is one), door (a Part has several)

**Renderer**:
What draws Kabuki apps using React, Lit or Direct HTML: a folder under `src/renderers/`, with its own paths, such as `@kestack/kabuki/react`, `/react/routing`, `/react/start` and `/react/pwa`. It draws and decides nothing, and no other Renderer needs it. An app chooses one by what it imports, so it carries no other. Not to be confused with what `makeRenderer` gives, which draws an app's pages at the build.
_Avoid_: adapter (that is where the URL lives), framework, binding

**Shared**:
The half of a Part that no view library touches: what a View draws from, what each place in the mounted Routes shows, the build, the page's data, the Service Worker. Every Renderer is written over it, and an Actor, a Route file or a `static.server.ts` imports it alone, at `@kestack/kabuki/routing`, `/start/static` and `/pwa`.
_Avoid_: common, headless core, engine

### The tree

**Actor**:
One piece of the app: its Model and States, the Input and Props it takes, the Messages it accepts, its Update, the Capabilities it Requires and Provides, and the Children it Invokes. A state machine and an actor at once: Messages are the only way it changes, and its State decides which Actors exist below it. A description, not a running thing and not a component. Made in two steps, its Shape and its Build, which together are its Definition.
_Avoid_: Node, component, machine

**Shape**:
What an Actor is, as `Actor.define` gives it: its name, what it is about, its Schemas, what it Emits, the Operations it answers, its data entries and its Requires, which fix every type. It is the Actor's whole surface: what it holds, hears, tells its parent and answers. Each Schema is written whole, or as what it is made of: a struct as its fields, a tagged union as its cases by tag, each its fields or a struct of them, which may be described. It runs nothing and imports only other Shapes, so anything may import it. It builds its Actor itself: `Counter.build({ … })`. Named after the Actor: `Counter`.
_Avoid_: definition (that is the Shape and the Build together), spec, schema (on its own), type

**Build**:
How a defined Actor behaves, made by its Shape's `build`: its init, its Updates, its Children, Workers and Provides, written at the top, for as long as the Instance lives, or under `states`, in a State's block, for as long as that State lasts; and at the top alone its answers to its Operations, and, under `data`, how it reads each data entry its Shape declares, every one and no other. It is what runs, what a parent Invokes and what a View draws. Named after the Actor with `Live`: `CounterLive`, beside its Shape.
_Avoid_: implementation, instance (an Instance is a running Build)

**Definition**:
An Actor's Shape and its Build together, as one plain tree: each Child's place in it holds that Child's own Definition, at the top or in a State. What a Runtime runs, read by kabuki's own code alone; a tool reads the Blueprint.
_Avoid_: engine form, compiled, spec

**Blueprint**:
What an Actor is and does, made from its Definition, with nothing running: its name, what it is about as its Shape describes it, its Requires and its Schemas, each Message's with the description it is annotated with, and for each level, the top and each of its States, the Messages it has an Update for, its Workers and their Conditions, its Children with theirs, its Operations and the Capabilities it Provides; and at the top, its data entries, each with its Schema. Each State's level also holds the Schema of the data that State carries, and its States are exactly its levels besides the top. A Child's place in it holds that Child's own Blueprint, so the root's Blueprint reaches the whole tree an app can grow. A Runtime runs the Definition; every tool that describes an Actor reads the Blueprint, never the Definition.
_Avoid_: definition (that is how the engine holds the Actor), compiled, schema, spec

**Instance**:
One running Actor in the tree: its Path, its current Model, State and Props, the data it keeps, and its Children. Called an "actor instance" where "Instance" alone is unclear. The live Instance is the truth about the app: it holds its own data, a Message is handed to it by reference, and its View subscribes to it alone. Views draw an Instance; Messages are sent to one. In a Snapshot it is plain data, and its State's tag is repeated at its top, so a check on it tells which State it is in and which Children that State holds. Code outside the tree reaches the root Instance through its Runtime, typed by its Actor, and from it any Instance below, or any one straight at its Path, which is the same Instance: it reads their data and their Workers, Sends to them, asks their Operations, tries a Message to learn what it would do, and waits `until` their data passes a test, and changes nothing else. A try checks the Message and runs the Update on what the Instance holds, and writes nothing: nothing is Sent and nothing runs, and it says the Instance is not found, the Message is refused and why, no rule handles it in this State, it changes nothing, or the Snapshot after it, the Model fields it changes, the Commands it asks for and what it Emits. An Instance that has stopped reads as it was when it stopped, and nothing Sent to it arrives.
_Avoid_: ref, process, live node, store

**Path**:
Where an Instance lives, as text: its parent's Path, then the State its Child is written in if it is written in one, the Child's name, and its key if it has one, as in `App/Inside:downloads/files[3]`. A key is written as `encodeURIComponent` writes it, and a lone surrogate in it, which that cannot write, as `%u` and its four hex digits, such as `%uD800`. Fixed when an Instance is made. A Child made again, a new key or the same `while` holding again, has the same Path as the one before it; the old Instance object is stopped, so a Message to it is dropped. Without its keys, the same path is the Instance's place in the root's Blueprint, which is how a tool finds what an Instance is. A Path taken from a Snapshot knows its Actor, so only that Actor's Messages can be Sent to it. Code holding an Instance needs none: the log, tools and `runtime.at(path)` use it.
_Avoid_: address, instance ID, number, URL (the Router's is another thing)

**Child**:
An Actor its parent Invokes, named in a level's `children` and made with `Actor.child`, with a Condition, as a Worker is written: `children: { rows: Actor.child(RowLive, { each, input, props, emits }) }`. `Actor.child` is typed by the level it is written in, so every function in it is checked against the parent's data and the Child's Actor. Written at the top, a Child exists for as long as its parent and lasts through every Transition; written in a State's block, for as long as that State lasts. Within that it exists always, `while` a test on the parent's data holds, or once per key `each` names, or per row it gives, by the row's `key`. A Child that may be absent is typed so in its parent's View. The State and the Model decide which Children exist, never the View. A parent controls a Child only by whether it exists and by its Props, and never Sends to it; it hears from it only what it Emits. What a parent must control, it owns.
_Avoid_: slot, dependency, subcomponent

**Input**:
The data a parent hands a Child when it Invokes it, which the Child's init starts from. From then on the Child owns that data; the parent keeps only the key. Read once: what the parent wants the Child to see from then on is its Props, and a parent that must start a Child over gives it a new key, which is a fresh Instance.
_Avoid_: params, args, controlled input

**Invoke**:
What a parent does to its Children: the State and each Child's Condition say which exist, and each one starts or stops as that changes; one that comes back is a fresh Instance. Leaving a State stops every Child it Invoked and everything they own. Declared in the Actor's Build, never called from code.
_Avoid_: spawn, create, mount

**Snapshot**:
The whole app as one plain value, read from its live Instances: every Instance, with its Path, its Actor's name, its State, its Model, its Props, its data and its Children, and the app's Time. Of its data it keeps, per entry a value was set for, only the last value and the key it was set for; each entry's status is worked out from them, never kept. Built only when asked, sharing every Instance that did not change since the last one, so two Snapshots around one Message differ only on the path it changed. Init makes the first one from the root's Input. It holds data only: which Workers and reads should run and which Children exist follow from it and the Definition, and how each is doing is known only to the Runtime. Saved, every value in it is its Schema's encoded side, so that side must be JSON-safe; loaded, it is checked against the code as it is now, and one that no longer fits, or saved before Instances kept data, is refused. A Runtime is made from one, and can become one.
_Avoid_: store, app state, actor system

### Data and change

**Held**:
What an Instance holds at one moment, as its own code reads it: its Model, its State, its Props and its data, each data entry worked out as its status and value. What an Update is given beside its Message, what a Worker's or a Child's Condition, an Operation, `self.get`, `until`, `try` and a View read, and what a selector takes, typed from a Shape as `InstanceOf`. A data entry's `args` read all of it but the data.
_Avoid_: data (that is the field of reads), scope, snapshot (that is the whole app), context

**Model**:
The data an Actor keeps in every State. Always a struct and serializable, described with Schema. An Update gives only the fields that change. Every new Model, from init or an Update, is checked against its Schema, an Update's only where it differs from the last, as is every State and Input; one that does not match changes nothing.
_Avoid_: shared, store, context, props

**Props**:
The data a parent hands a Child for as long as it lives, worked out from the parent's Model and State after every Update of the parent. The Child reads it and never writes it: its Update sees it with every Message, its Workers' Conditions read it, and its View draws it. A change runs none of the Child's rules; the Child sees it at its next Message. Only the direct parent hands Props, or for the root, whoever runs it, through its Runtime. Never in the log: Replay works it out again from the parent.
_Avoid_: context (Effect's word), controlled input, parameters

**State**:
Which one of an Actor's exclusive situations it is in, with the data that only exists in that situation. An Actor without States has exactly one. An Actor's Model and State together are all of the data it owns; its data entries hold what it reads from outside.
_Avoid_: status, mode, phase

**Data**:
What an Actor reads from outside and does not own, beside its Model, State and Props: whether the browser is online, a row a server holds. Its Shape declares each entry under `data`, by name: the Schema of its value, and the value it holds before any is set, its `initial`, `null` unless given. Its Build says how to read each one: `args`, worked out from the Instance's Model, State and Props, never its data, and `read`, a scoped Effect handed the args and `set`. A one-shot read calls `set` once; one that follows a value calls it each time the value changes. An entry is read as `{ status, value }`, a `DataEntry`, worked out from what the Snapshot keeps and the key its args give now, their canonical JSON: `initial`, holding its `initial`, until a value is set; `ready`, holding the value set for that key; `changing`, holding the value set for another key, once the args change, so a View can dim or hide it. Each read is a Worker the Runtime owns, one per entry, for its key: a key that changes closes the old read and starts one for the new key, and a value set by a read that has stopped is dropped. Reading never runs in an Update, and nothing reads on a server. What a value set is in the log is a Data entry, not a Message.
_Avoid_: resource, fetch, loader, query (that is outside code asking)

**Transition**:
An Update that ends in a different State than it started in. Leaving a State stops its Workers and its Children; entering one Invokes its Children and starts its Workers. Staying in the same State with new data is not a Transition, though keyed Children still follow the Model.
_Avoid_: re-entry, navigation

**Message**:
A fact that happened, addressed to one Instance: a click, a timer tick, a Command's result. The only way a Model or State changes. Every Message Sent is checked against its Actor's Schema first, and one that does not match is refused at the Send and never reaches Update or the log. Always serializable, so a log of them can leave the page.
_Avoid_: event (XState's word; Kabuki uses Elm's names), action

**Log entry**:
One Message as it is played, or one Data entry: for a Message, the Message, the Path it is sent to, its Source and its Time. What a Send or a read's `set` makes, what Replay plays, and what a Runtime tells whoever subscribes. Typed `Entry`. Kabuki keeps none; DevTools' Recorder numbers the ones it keeps.
_Avoid_: history entry, envelope, event, packet, entry (on its own: the Router's Entry is another thing)

**Data entry**:
The Log entry a data entry's read makes when it sets a value: the Path it is for, the entry's name, the key it was read for and the value, as its Schema encodes it when saved, its Source the read, and its Time. Playing it keeps the value and the key and runs no Update, so it Emits nothing and is a Chain of its own. A value equal to the one kept for the same key, by its encoded JSON, makes none, so a read answering the same thing twice adds nothing. A value its Schema refuses is a defect in the read and makes none. Replay and Seek give every value from it, and run no read.
_Avoid_: data message, set message, update (that is the rule)

**Source**:
Who Sent a Message, or set a value: the Instance, and what in it did: its View, a Command by its name, a Worker by its name and key, what it Provides, or a data entry's read by the entry's name, the Source of every Data entry. The same Instance the Message goes to, except for a Message a Capability's function Sends to its Provider, which comes from the Instance whose Command or Worker called it, and an Emit, which comes from the Child that Emitted it, named by the tag of what it Emitted. A Message Sent from outside the tree, by a test, a tool or the server the app runs on, comes from outside, not from an Instance, named by whoever Sent it if it says. Kept with the Log entry to show who talked to whom; Replay never reads it.
_Avoid_: sender, origin, caller

**Time**:
When a Message arrived, in milliseconds: from 0 at init, carried on from the Snapshot's Time when a Runtime is made from one or restores one, and standing still while it is stopped. Stamped by the Runtime and kept with the Message, and the Snapshot keeps the Time of the last one. Update reads it, so Replay gets the same answer as the running app. The one clock the app and its log share. It is how long things take inside the app, not a date: a moment in the world, a session that expires or a reminder at nine, is data a Message carries, and a Worker waits for it on the real clock, so it holds across a reload, a Fork and a server starting over. Update never reads the real clock itself, as it reads nothing but its arguments.
_Avoid_: timestamp, now, clock (on its own), date

**Update**:
The pure rule that takes what the Instance holds now, its Model, State, Props and data, a Message and its Time, and returns the fields of the Model that change, the next State, the Commands it asks for and what it Emits. It never sees Capabilities, so Replay can run it with nothing else. Written under `on`, at the top or in a State's block; the State's rule wins over the top one, and a Message with no rule in either is ignored. A Message with no rule anywhere, at the top or in any State, is always ignored, and making its Actor warns of it. The only thing that changes the Model, so whatever is running is readable from it.
_Avoid_: reducer, handler

**Emit**:
What a Child tells its parent: a tagged value its Update returns under `emit`, checked against the `emits` its Shape names. The parent's slot for the Child turns each one into one of the parent's own Messages, given the Child's key, and the Runtime Sends it to the parent right after, played before any Message already waiting; it is in the log as its own entry, its Source the Child. One the slot does not turn is not heard, so a Child fits any parent. Between a parent and its own Child; what any Actor further down may need is a Capability.
_Avoid_: output, event, callback

**Chain**:
One Message and the Emits it set off, played together: an entry whose Source is not an Emit, and every Emit entry right after it, the Child's before its parent's, depth first. Read from the log's order alone; nothing about it is kept. A Command's answer, a Worker's Send, a View's and one from outside each start their own.
_Avoid_: cascade, causal chain, trace, flow

**Replay**:
Rebuilding the app after a list of Log entries from the Snapshot they start from: `Snapshot.replay(actor, start, entries)` makes a Runtime in `mode: 'snapshot'` from the start and plays each entry on it with `apply`, each Message with its Time through the Instance at its Path, and each Data entry's value kept with its key. The same Instance code plays a Message live and in Replay, so they cannot differ. A Message for an Instance that is gone is dropped, as it was when it was Sent; Replay never makes an Instance the Messages did not. An Emit is not Sent again: it is its own entry. A Message that no longer fits its Actor's Schema is warned of and skipped. No Capabilities, Workers, reads or Commands run.
_Avoid_: rehydrate, rebuild, preview

**Step**:
The app right after one Log entry, or at the start of a recording: its Time and its Snapshot, and nothing else. What a Seek draws. Nothing between two Messages is a Step. Kept and numbered by DevTools' Recorder, not by Kabuki.
_Avoid_: index, tick, position, replay (the way a Step is made)

**Change**:
What changed between two Snapshots, per Path: an Instance added or removed, with its data; its State before and after; each Model and Props field before and after; each data entry whose status or value differs, before and after, as it is read; and the Workers its data now asks for or no longer does. Worked out by `Snapshot.changes`, skipping what is the same object in both, so one Message's Change, its Snapshot before and after, walks only the path it changed. Never kept: a Message and the Snapshot before it always give the same one.
_Avoid_: diff, patch, delta, effect

**Seek**:
Drawing a Snapshot while the Runtime stays where it is, running or stopped: the App's `seek(snapshot)` draws it through a Runtime in `mode: 'snapshot'`, and `toHead()` draws the live Runtime again. Nothing runs and nothing can be Sent to what it shows. Which Snapshot to draw, a Step replayed from a recording, is DevTools' to say.
_Avoid_: replay, rewind, go to

**Fork**:
Having the Runtime become a Snapshot, often an earlier Step, and carry on from it: `runtime.restore(snapshot)`, or the App's `fork(snapshot)`. All work stops, the Instances become the Snapshot's, an Instance at the same Path kept as the same object, and the work starts again if it was running. No Command runs again: a Command belongs to the Message that asked for it, so work that must go on in a State is a Worker. Always the same Runtime. DevTools' Recorder drops the entries after the Step it Forks from, so its recording stays one line.
_Avoid_: rewind, restart, branch

**Time Travel**:
Drawing the app at a Step it Seeks: the entries up to it are Replayed, and the app is drawn at that Message's Time. The Runtime stays where it is underneath, and nothing can be Sent from the past; going on from there is a Fork. DevTools' work, through the Recorder.
_Avoid_: undo, rewind, snapshot history, pause

### Work

**Command**:
An errand an Update asks for: made once, outside any Update, as a name, the Schema of its args and an Effect run from those args; an Update asks for it with its args. It ends with at most one Message, Sent to its Instance, and turns its own failures into that Message. Fire and forget: never in the log, never replayed. For work with nothing to show while it runs: replace the URL, tell a cache, call a Capability. It gets Capabilities from Effect. Nothing stops it but its Instance stopping; work that must be stopped, show progress, or survive a stop is a Worker.
_Avoid_: effect, side effect, task, invoke, cancel (there is none)

**Worker**:
Work that runs for exactly as long as its Condition holds: a socket, a timer, an upload, a multi-step process. A named, scoped Effect that Sends its Instance any number of Messages and reads what it holds now, its Model, State, Props and data; it gets Capabilities from Effect. Each data entry's read is a Worker too, written for it and owned by the Runtime, which sets a value rather than Sending. It must be able to start from the Model alone, because it starts again whenever its Condition holds anew. One Worker runs per key its Condition names.
_Avoid_: lifetime, subscription, activity, process, job, Web Worker

**Condition**:
What a Worker is owned by, read from what its Instance holds, its Model, State, Props and data, whenever it changes: the Instance, or the State it is written in, and within it always, a yes or no, or a list of keys. When a key appears its Worker starts; when it goes, the Worker's Scope closes and its finalizers run. Nothing stops a Worker but its Condition, so stopping work is changing the Model.
_Avoid_: trigger, guard, dependency, cancel, handle

**Finalizer**:
What a Worker does as its Scope closes, whether it finished or its Condition stopped: close the outside world. It never Sends; the Update that changed the Condition already recorded why, with its Time.
_Avoid_: cleanup hook, teardown, on exit

**Work report**:
What the running app's work is doing now, read from its Runtime alone: each Worker, and each read by its data entry's name and key, waiting for the Capabilities above it, running, finished or failed, with its failure and the Time it started; each Command still running; each Provide building, built or failed; and the latest failures, kept after their Instance stops. Never in a Snapshot or the log, so a past Step has none.
_Avoid_: status, health, runtime state, diagnostics

**Settled**:
No Command running, no Provide building and no Worker or read waiting: the app has done what it was asked, though a Worker may Send, or a read set a value, again at any time. What a tool waits for after a Send; an empty Mailbox is not it, since the Mailbox drains before a Send returns.
_Avoid_: idle, quiet, done

**Operation**:
A request outside code makes of an Instance, and the response it gets: the Actor's contract with the world outside it. Declared in its Shape with what it is asked with, what it answers, one `result` or a `stream` of values, and, if named, its `error`, each a Schema; answered by a function at the top of its Build, never in a State, returning an Effect, of the answer, or of a Queue of values for one that streams. It reads its Instance and the Capabilities the Actor Requires, Sends its Instance Messages, learning what became of each, and waits `until` what the Instance holds passes a test. It changes the Instance only through those Messages, which the log keeps as Sent by it; its answer is never in the log. It is askable in every State, and runs until it answers, its asker stops waiting, or the Instance stops. Asked only from outside the tree, through a live Instance; a Parent, a View and a descendant never ask. Its args, its answer, each value of its stream and its failure are checked against their Schemas. Asked of an Instance that has stopped, or while the Runtime is stopped, it fails with `Stopped`.
_Avoid_: query, ask, probe, request handler, RPC, call, method

### Capabilities

**Capability**:
What an Actor can rely on from above, or offers to everything below it while in a State: a projection of its Model and State, functions that return Effects, or both. Built on an Effect service and identified by its key. A function on it may Send a Message to the Instance that Provides it, so a descendant asks an ancestor for a change without knowing where it is; it is called from a Command or a Worker, never from a View.
_Avoid_: service (for this), context, interface, dependency, input, output, request (for its functions)

**Requires**:
The Capabilities an Actor's own Workers, Commands and Provides may use, as a list: nothing else is in reach of its code. It is about the Actor alone, never its Children. What an Actor still needs from above is its Requires plus whatever its Children need that it does not Provide where they are placed; that need bubbles up until an ancestor Provides it, and the app's Layer covers the rest.
_Avoid_: inject, consume, depends on

**Provides**:
The Capabilities an Actor gives its descendants, each level naming the ones it gives beside the one Layer that builds them, which must build exactly those: one written at the top, one written in each State, or both. Only the Capabilities named reach the descendants, so its Blueprint knows them with nothing running. Written at the top, it is built once when the Instance starts and reaches the Children of every State; written in a State's block, it is built each time that State is entered, torn down when it is left, and reaches only that State's Children. It cancels out what the Children below it need. A Capability that follows the Model watches its Instance's changes itself. The nearest Provider wins. Most belong at the top; a State Provides only what can exist only in it.
_Avoid_: exposes, exports

**Service**:
The implementation behind a Capability that wraps an outside thing: a table, an agent process, a socket, a client. Kept by the Actor whose Provides or Workers use it. A Capability that is a projection of its Provider's own Model and State has no Service.
_Avoid_: adapter, client (as a kind), capability (for this)

### Routing

Gone, with the old Router and the query Part: Page, Place, Loader, Paths (now a Route's `paths` in `Start.static`), Render Mode, Status, Data cache, Stale time, Reload, Query, Query cache and Mutation. An answer from outside is `@kestack/replica-toolkit`'s `ReplicaResult`.

**Route**:
One typed place in the app, with its params and query: what a URL means once it is read, one tagged value per level, its `child` the level under it or `null`. Every URL reads as exactly one Route, a Redirect, or not found, rather than failing. Plain data, JSON-safe once encoded: held by the Router in its Model, and handed down as Props.
_Avoid_: page, path, location, screen, place

**Route definition**:
What `Route.at(path, { params, query, search, data, metadata, children })` writes: one level of the URL tree, its path relative to the one above it, the Schemas that read its params and query, the Schema of its Static Data, and its Metadata. Knows no Actor and no Renderer.
_Avoid_: route config, page definition

**Routes**:
What `Router.define` gives: the app's URL tree, its base, the root's Metadata and its Redirects. It makes every Route, `routes.Blog.Post({ slug })`, reads a URL into a Route and writes a Route back as a URL, and says each Route's Static Data files and Metadata, so none of them can disagree. Imports no Actor, so any Actor may import it to move the app; it runs nothing, the Router does.
_Avoid_: route table, route map, router definition, router (the Actor)

**Mount**:
`Router.mount(routes, tree)`: joining each Route to the View of the Actor that draws it, or to a `layout` with no Actor, with the `props` and `input` that Actor is made with from the Route's params, query and Static Data. Its tree has the Routes' keys, and the types hold it to them. Gives the Router's View, with `startAt` and `preload`, for `View.app`, `Start.app` or `Scene.headless`.
_Avoid_: route registration, router view

**Route Actor**:
The Actor drawn for a Route: a plain Actor, defined and built as any is, that knows nothing of URLs and is handed what it shows as Props. Mount makes it a Child of the Route Actor above it, there while the URL names its Route: new params make a new Instance, a new query keeps it. So a parent's Provides reach every Route under it, and a Snapshot draws any past page.
_Avoid_: page, page actor, route component, screen

**Outlet**:
Where a View draws the Route under its own: `<Router.Outlet />`, or `Router.outlet` where there is no JSX, with a `fallback` for when the URL ends at its own Route, and the not-found View at the root. It draws the child's `pending` while its Static Data loads, and its `error` if that fails.
_Avoid_: children slot, router view

**Router**:
The one Actor routing adds, above the root Route Actor, made by Mount: it holds the app's history, as Entries and where it is in them, and the Static Data its Entries near the current one need, and is sent every move. A move lands at once; a Route whose Static Data is not there draws its `pending` meanwhile, and `navigating` says so. The only thing in an app that knows about URLs.
_Avoid_: navigator, history (on its own), router (for the Routes)

**Navigation**:
The Capability the Router Provides to everything below it: push a Route, replace it, go back or forward, and Preload, each one Message to the Router once no Blocker holds it. Moving between Routes is a Child coming and going, never "a navigation".
_Avoid_: router (the Actor), history

**Move**:
The last change of the Router's current Entry: where from, and how, a load, push, replace, back or forward. What enter and exit animations and Scroll restoration read.
_Avoid_: transition (Kabuki's Transition is another thing), navigation

**Entry**:
One step of the Router's history: a URL, its Route or the path not found, and the key the Router gives it, from a counter in its Model so a Replay gives the same keys, so Back and Forward land on an Entry it knows. A push makes a new one after the one shown; a replace makes a new one in its place.
_Avoid_: history entry, location, state

**Blocker**:
What stops a move until the user says, `Router.useBlocker(when)`: a push or replace is held, a Back or Forward the browser already made is undone and held, until `proceed` or `reset`. While one is on, leaving the page asks too. Kept outside the Snapshot; never blocks a Snapshot Runtime.
_Avoid_: guard, prompt, confirm

**Preload**:
Loading the code of the lazy Views and the Static Data of a Route the app may move to: from a link on hover or once in view, or from an Update with `Router.preload`. A move made meanwhile joins it.
_Avoid_: prefetch

**Scroll restoration**:
Where the window and every element with `data-scroll-id` were, kept under the Entry they were scrolled on and put back on Back and Forward: a new Entry starts at the top, or at its `hash`, unless the move says `resetScroll: false`. Always on, kept outside the Snapshot.
_Avoid_: scroll memory, scroll position

**Redirect**:
Going somewhere other than the URL asked for, in place of it, so Back never returns to it: written in the Routes for a URL that is never a place. A URL that reads as a Route but is not how that Route is written is replaced the same way. A move that depends on logic, such as signing in first, is a Route Actor's `Router.replace`.
_Avoid_: guard, forward

**URL**:
Where the app is, as the live Router writes it into its Adapter: a Command per move, and nothing when the Adapter already shows it. Time Travel never touches it: a past Step is a drawing of the app, and the move that led there is one Message on the Timeline.
_Avoid_: location, path (an Instance's Path is another thing), sync

**Adapter**:
Where an app's URL lives: in memory, the default, so any app, test or Scene routes without touching a URL; or the browser's own history, `Router.browser()`, which Start gives. Given in the app's Layer; the Routes and every Actor are the same whichever it is.
_Avoid_: backend, driver, host, mode

**Metadata**:
What a Route says about itself to the browser and to search: its title, description and the tags that link and share it. Written on the Route definition, from its params and its Static Data once there, merged from the root's down; the build writes it into each page's head, and the Router writes it again after every move. A View never writes it.
_Avoid_: head, meta, SEO, document

**Static Data**:
A Route level's JSON at a path, the same for every visitor until the next deploy: one file per level and path, under `/_data`, made at the build by `Start.static` in `static.server.ts`, or by the CDN Worker. The Router loads the files of each level a move changes, all at once, keeps them in its Model, and mount hands each to its node, decoded, to make its Route Actor's Props; the Route Actor is made only once its data is there. Anything for one visitor is read in the browser, through `data` or Replica.
_Avoid_: loader, loader data, payload, static props

### Drawing

**View**:
How one Build is drawn, as a component of its Renderer: it reads the Model, State, Props, data and current Children of one Instance, and can only Send. A parent's View hands it nothing but where to draw. A parent's View can also read its own Children's Model, State, Props and data, to draw them, but never Send to them. One function draws every State, so a Transition keeps the DOM, and an Instance that has stopped is drawn with its last data while it leaves the page. It subscribes to its own Instance alone, and never sees Capabilities, so it draws a Snapshot through a Runtime in `mode: 'snapshot'` exactly like the live app. Kept apart from the Actor, so the same Actor can be drawn more than one way or not at all.
_Avoid_: render, template, component (on its own)

**Send**:
Hand a Message to an Instance: it is played at once, as one Log entry. The only thing a View can do besides drawing; Workers and Commands can Send only to their own Instance. Code outside the tree can Send to any live Instance it reached through the Runtime, and learns what became of the Message: handled by a rule, ignored with none for it in that State, queued behind one being handled, or refused, the Instance gone, the Runtime stopped or the Message not matching its Schema.
_Avoid_: dispatch, emit, trigger

**Host**:
What the Runtime gives the Instances it runs: a way to Send to any Instance, the Time, and the Capabilities of the app's Layer. Only the Runtime holds a Host; an Instance's own Workers, Commands and Provides can Send only to it.
_Avoid_: self, context, environment

**Runtime**:
What an app runs as, one per app: the live Instances, from the root down, and the work they ask for. It runs from the moment it is made, from a Snapshot or from the root's Input: every Message Sent is played at once on its Instance, its Commands run, and the Workers, reads and Provides its data asks for run. Handed a Snapshot by `restore`, it becomes it. Stopped, all of that stops and a Send is refused; started again, the work starts from what the Instances hold and no past Command runs. Made stopped, it runs nothing until it starts. In `mode: 'snapshot'` it builds the same Instances with no Layer, runs no work, takes no Send, and plays entries with `apply`: how a past Snapshot, a Static page or a Replay is made. It keeps no log: it tells whoever subscribes the entries it played. In a browser it is made when the app is first mounted and let go when the last drawing goes; on a server it can run with no drawing at all, for as long as the process lives.
_Avoid_: store, engine, interpreter, actor system, live, preview

**App**:
An Actor tree with its Layer, made into one component: it makes one Runtime for every mount and draws it, or the Snapshot it Seeks. Each View draws its Instance; a Send from a Snapshot is dropped. It keeps no past: when its last mount goes, it leaves the Snapshot it was at in the `registry` under its name, and the next mount carries on from it.
_Avoid_: stage, root, provider

**Attachment**:
A function Kabuki calls with each App's running Runtime when it starts in a browser, which returns how to stop it; Kabuki calls that when the Runtime stops, at the last unmount or a hot reload. Given through the `attach` option, it is how something outside the app, such as a devtool, runs beside it without Kabuki knowing what it is.
_Avoid_: plugin, hook, extension

### Serving

**Start**:
What makes an app's first drawing, at the build and never at a request: for each Static page, it reads the path as a Route, makes each level's Static Data at once, makes the Snapshot the app starts from, and draws it in the Document, with the Static Data beside it, so the browser hydrates it and carries on. Beside them it writes the App Shell, the Pages manifest, `sitemap.xml`, `robots.txt` and `_headers`. Never runs a Runtime: what it draws is pure. `Start.app` says what the app is in `src/app.tsx`, `Start.static` its Static Data and paths in `src/static.server.ts`, and `start()` is its Vite plugin.
_Avoid_: framework, server, SSR

**Document**:
The page's HTML around `#root`, written once: where `Start.Head` puts the Metadata, the styles and the preloads, and `Start.Scripts` the page's Static Data and the entry script, and where code that must run before the first paint is written inline. Drawn once per page at the build, and never hydrated.
_Avoid_: shell, layout, root, html

**App Shell**:
The Document with `loading` in `#root` and no page drawn in it: `/_shell.html`, the same for everyone until the next deploy. The browser draws the app into it at its own URL, loading that Route's Static Data like any move. What a host answers a path with no file, and what the PWA answers every navigation with, offline too. Without a `static.server.ts`, the whole app is its App Shell.
_Avoid_: shell page, skeleton, empty page, SPA fallback

**Static page**:
A page the build drew as HTML, `dist/<path>.html`, with its Static Data beside it: every Route without params and every path a Route's `paths` lists, unless it says `prerender: false`. In CDN mode the CDN Worker draws it on the first request instead, keeps it, and forgets it when told.
_Avoid_: prerendered route, SSG page

**Pages manifest**:
`/_kabuki/pages.json`: every Static page, with its path, its Route, its HTML and Static Data files and a hash of them, its title, and whether it is indexable; and where the App Shell is. Written by the build from the Routes, so it cannot disagree with them; the PWA reads it to keep pages for offline.
_Avoid_: sitemap, route manifest, page list

**CDN Worker**:
The Worker that draws Static pages on Cloudflare's CDN the first time each is asked for, with `start({ cdn: cloudflare() })`, for a site with more pages than a build should draw: it keeps each page and its Static Data in the cache, and forgets the ones a `POST` to its revalidate path names. Everything else it answers from the built files.
_Avoid_: SSR worker, edge renderer

**PWA**:
What `start({ pwa })` makes an app installable and offline with, at `@kestack/kabuki/pwa`: the manifest and icons, a Service Worker that precaches the App Shell and the hashed assets, answers every navigation with the App Shell, reads Static Data stale-while-revalidate, and keeps the pages the app asks it to; and, in the page, its status, updates, install and online state. The Web Platform draws its prompts.
_Avoid_: service worker (on its own: it is one part), offline mode

### Seeing the app

**Timeline**:
A bar for picking the Step shown: every Step the Recorder keeps, in order. Picking a Step Time Travels the app, Go to Head goes back to the live Runtime, and a Fork carries on from the Step shown, dropping every Step after it. The docs site has one under each demo.
_Avoid_: history, message list, scrubber

**Place**:
Where an Instance is drawn now, as its renderer says: boxes, in the renderer's own units, and how to bring it into view. Kabuki knows only that an Instance has Places; what draws it tells where. An Instance may have several, or none.
_Avoid_: element, node, rect

**DevTools drawer**:
The way for a person to look inside the app, over it in its page or in DevTools: its Instances as a tree, what each can do now, a box around one where it is drawn, and the Fake world it runs in. Defined in the [DevTools Kabuki context](../../devtools/kabuki/CONTEXT.md).
_Avoid_: inspector, debugger, panel, stage

### Faking

**Fake**:
One service pretended in a browser, in plain Effect, as `Fake.make` makes it: its name, its state, the facts it knows, as a Schema, with where it starts, its controls, and its Layer, the service the app uses, built over the state and watching it. Each control is one thing a person or an agent may do to it: the Schema of its payload, and what it does to the state, or the reason, a person can read, why it cannot. A description: it holds no state, and knows no Actor, DevTools or RPC.
_Avoid_: mock, stub, Actor (a Fake runs none), edge

**FakeWorld**:
An app's Fakes together, each named once, as `FakeWorld.make` makes them: one Layer of every Fake's service, every Fake as it is now as a Stream, and one way to run a control by its Fake's name and its own, its payload decoded by its Schema, saying `'done'` or why not. It keeps nothing: each build of its Layer starts every Fake from its `initial`, or from where `start` says, in that build's Scope, and the world ends as the Scope closes. Built twice, each build is a world of its own, and what is shown and controlled is the latest one still open. A build made to play a Scene is told so, `Playing`, which each Fake's Layer may read: one that remembers its state across page loads loads none of it then, so the Scene starts where it says. It holds the app's openings: only the file that makes it imports Scenes and Moves, so they never reach a production build.
_Avoid_: fake mode, sandbox, environment, saved world

**Machine**:
A set of Fakes a FakeWorld holds apart, by a name, as `machines` gives them: one computer's folder, sign-in and processes, beside another's. Its Fakes are named `<machine>.<fake>`, controlled and shown as any other, and their services are not in the world's Layer but in `world.machine(name)`, given only to the programs that run on it. The world's own Fakes, such as the network, are shared by every Machine.
_Avoid_: device, node, host

**Story**:
A test of one Actor's logic alone, as Effect UI's `Story` tests a component's: the Actor mounted as its parent would, with its Input and Props, then Messages Sent, Props handed and Children's Emits spoken for, each step running its Updates at once, pure. Its Workers and Commands never run: the test says what each reports. `Story.make` gives the cursor, strict, failing on an Emit or a Command left unacknowledged; `Story.check` runs random Stories and `Story.explore` every one up to a depth, each checking an `invariant` and a `transition` and writing a failure as Story steps. It knows no Fake, Stage or screen; what a person does is a Flow's. Which test goes where is in [docs/testing.md](docs/testing.md).
_Avoid_: unit test, spec, Scene (that plays the app on its Fakes)

**Flow**:
What a person does with the app, from opening it to where the story ends, as `Flow.make` makes it: a name and a Path. Played Instant it is a test, where nothing waits in real time; played at a speed it is for a person to watch. It always opens the app anew. Flows are held in Groups, and Groups in Groups. How is in [docs/flows.md](docs/flows.md).
_Avoid_: scenario (that is the real apps together), journey, Scene and Move (what it replaces)

**Path**:
An opening and the Steps after it. It never changes: `next` gives a longer one, and takes only a Step that starts in the Place where the Path is and whose facts fit.
_Avoid_: tree, sequence

**Place**:
Where the app is, read from one Actor, as `Flow.place` makes it: "the chats". Each Step starts in one and ends in one, and the app must then really be there.
_Avoid_: state (an Actor's is one of several things it may read), screen, page

**Step** (of a Flow):
One whole interaction from a Place, as `place.step` makes it: its acts, where it ends, what must then be seen, and the facts it needs, gives and ends. One that takes something is a function that makes it.
_Avoid_: action, event, move

**Act**:
One thing a Step does: a person's click, hold or typing, a wait, or a Fake's control.
_Avoid_: action (that is a Message), Step

**Scene**:
Replaced by the Flow, and kept until every app has moved over. One moment in an app's life in fake mode, as `scene(name, { steps, expect, next })` makes it from `Scene.for(Actor)`: what happens, and what must then be true. An opening's name says how the app is opened, and every other name is one thing that happens next, in the present tense, so one path reads as a story: "Opens Connect for the first time, then the sign-in service goes down, then chooses Google." A Scene has at most three next Scenes; more go under the change in the world they share. Its steps are the only way it acts: a Message Sent to its Instance or one of its Children, a Fake's control, a click or text typed on the screen, or new Props for an Actor mounted alone; it never sets a Fake's state. Its `expect` is one test of its Instance, typed by its Actor and narrowed by `_tag`; its `see` what must be on the screen, by Locators; its `emitted` what an Actor mounted alone must have Emitted. Its `next` is what may follow: its Actor's Scenes, and a Child's own, placed by slot, and key for an `each`, which are played on that Child's Instance and never name their parent. Scenes form a tree that follows the Actor tree, from the root Actor's openings, the ways the app is opened: the first time, offline, with a slow sign-in. Each opening is written with `scene.opens`, and nothing below the openings is. An opening's steps run on the world before the app starts, so they are controls alone, and the app is started after them. Every other Actor's Scenes are a list of what may happen once it exists. Its id is the path of names from its opening, each a slug, a Child's slot and key between: `opens/signs-in-as-ada/account/picks-a-nickname`; siblings, and openings, share none. An isolated Scene, written with `scene.isolated` at the top of a Child's own list, mounts that Actor alone, the root of a Runtime of its own, with the Input and Props given and its Emits recorded; the app skips it, and the world keeps each one it reaches through `scene.child`. Its id starts with its Actor's name: `Mac:online-as-ada/removes-it`.
_Avoid_: scenario, fixture, test case, Story (its old name: a Story now tests one Actor's logic), state (a Scene stands in no State: it checks one), Move (that plays on from where the app is)

**Move**:
Replaced by the Flow, and kept until every app has moved over. What may happen now, from wherever the app is in fake mode, as `Move.make` makes it: a name and its steps, a Fake's control, a click, text typed, or a gap to watch in. `Move.for(Actor, …)` says which are possible, as a pure function of a live Instance and the world, so one is offered only when it can be played. One with a gap between its steps is a flow, as DevTools lists it; one without is an event. Only a gap takes time, and a speed stretches or drops it. It checks nothing: it is for watching, and a Scene for testing.
_Avoid_: Wait, action, scenario, Scene (that opens the app anew and checks it)

**Stage**:
Where a Scene is played: a FakeWorld, and a way to open the app on a new build of it, as a page load would: the last Runtime and its build let go, the world built again and told it is `Playing`, the opening's controls run on it, then a new Runtime from init, made stopped, for the play to start. A browser's is `Scene.stage`, which reopens the app with its Attachments still attached; a test's is `Scene.headless`, with no browser, from the root Actor, or what `Router.mount` gives, at a URL, which also opens one Actor alone, and draws on a screen when given one, in jsdom say. A Stage with no screen fails view steps and `see`. Either way an opening plays on the first Instance from the root down that is of its own Actor, so a routed app's are played on its Route Actor.
_Avoid_: harness, environment, sandbox, DevTools drawer

**Report**:
What playing a Scene says, as plain data a tool can send: each Scene on the path, root first, each of its steps with whether it ran and why not, and whether its `expect` held, failed, was skipped or was none; and the first failure: the Scene, the step or its `expect`, why, a Message refused, a Child not there, a control refused, or the `expect` that never held, and the Path of the Instance it failed at. Playing first opens the app on its Stage, then plays each Scene on the path, each step once the app is settled, and checks each `expect` once the app has settled after its steps, then on each later Snapshot until it holds or the time is up, so a State the app only passes through is never seen; once played, the app is whoever's to drive.
_Avoid_: result, test result, log

**Locator**:
Where something is on the screen, as a person finds it, for a Scene's view steps and `see`: by ARIA role and accessible name, by label, or by text, the first in the page's order. Its checks ask more of it: disabled, absent, its text, its value.
_Avoid_: selector, query, test id
