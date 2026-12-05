# Kabuki

An app is one tree of Actors that lives outside React. Each Actor is a small state machine driven by Messages; Effect runs everything that touches the outside world, and React only draws the tree.

## Language

### The package

**Part**:
One of the five pieces kabuki is learned and taken in, each its own subpath using only the ones below it: core, the Actors and how they run; query, the reads from outside they share and keep, in the Query cache; react, drawing them; routing, giving them a place in the URL; start, serving them as one app. Query and react each use core alone. An app takes as many as it needs, from the bottom up. Beside them, fake, at `@kestack/kabuki/fake`, is no Part: it uses core alone, fakes the services an app uses, and plays its Stories.
_Avoid_: layer (that is Effect's Layer), module, package (kabuki is one), door (a Part has several)

### The tree

**Actor**:
One piece of the app: its Model and States, the Input and Props it takes, the Messages it accepts, its Update, the Capabilities it Requires and Provides, and the Children it Invokes. A state machine and an actor at once: Messages are the only way it changes, and its State decides which Actors exist below it. A description, not a running thing and not a React component. Made in two steps, its Shape and its Build, which together are its Definition.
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
One running Actor in the tree: its Address, its current Model, State and Props, the data it keeps, and its Children. Called an "actor instance" where "Instance" alone is unclear. Views draw an Instance; Messages are sent to one. In a Snapshot it is plain data, and its State's tag is repeated at its top, so a check on it tells which State it is in and which Children that State holds. Code outside the tree reaches the root Instance through its Runtime, typed by its Actor and always live, and from it any Instance below, or any one straight at its Address, which is the same Instance: it reads their data and their Workers, Sends to them, asks their Operations, tries a Message to learn what it would do, and waits `until` their data passes a test, and changes nothing else. A try is worked out from the Snapshot alone, as Replay plays a Message: nothing is Sent and nothing runs, and it says the Instance is not found, the Message is refused and why, no rule handles it in this State, it changes nothing, or the Snapshot after it, the Model fields it changes, the Commands it asks for and what it Emits. An Instance that is gone from the Runtime's Snapshot reads as it was when last read, and nothing Sent to it arrives.
_Avoid_: ref, process, live node, store

**Address**:
Who an Instance is and where it lives, as one path from the root: its parent's Address, then the State its Child is written in if it is written in one, the Child's name, its key if it has one, and how many times the parent has Invoked that Child so far, as in `App/Inside:downloads#2/files[3]#1`. The same Messages always give the same Addresses, and an Instance Invoked again gets a new one, so a Message for an Instance that is gone is dropped. Without its keys and counts, the same path is the Instance's place in the root's Blueprint, which is how a tool finds what an Instance is. An Address taken from a Snapshot knows its Actor, so only that Actor's Messages can be Sent to it.
_Avoid_: instance ID, path, number, URL (the Router's is another thing)

**Child**:
An Actor its parent Invokes, named in a level's `children` and made with `Actor.child`, with a Condition, as a Worker is written: `children: { rows: Actor.child(RowLive, { each, input, props, emits }) }`. `Actor.child` is typed by the level it is written in, so every function in it is checked against the parent's data and the Child's Actor. Written at the top, a Child exists for as long as its parent and lasts through every Transition; written in a State's block, for as long as that State lasts. Within that it exists always, `while` a test on the parent's data holds, or once per key `each` names. A Child that may be absent is typed so in its parent's View. The State and the Model decide which Children exist, never the View. A parent controls a Child only by whether it exists and by its Props, and never Sends to it; it hears from it only what it Emits. What a parent must control, it owns.
_Avoid_: slot, dependency, subcomponent

**Input**:
The data a parent hands a Child when it Invokes it, which the Child's init starts from. From then on the Child owns that data; the parent keeps only the key. Read once: what the parent wants the Child to see from then on is its Props, and a parent that must start a Child over gives it a new key, which is a fresh Instance.
_Avoid_: params, args, controlled input

**Invoke**:
What a parent does to its Children: the State and each Child's Condition say which exist, and each one starts or stops as that changes; one that comes back is a fresh Instance. Leaving a State stops every Child it Invoked and everything they own. Declared in the Actor's Build, never called from code.
_Avoid_: spawn, create, mount

**Snapshot**:
The whole app as one plain value: every Instance, with its Address, its Actor's name, its State, its Model, its Props, its data and its Children, and the app's Time. Of its data it keeps, per entry a value was set for, only the last value and the key it was set for; each entry's status is worked out from them, never kept. The only truth about the app's data. Init makes the first one from the root's Input, and one History entry after a Snapshot gives the next, purely: nothing runs. It holds data only: which Workers and reads should run and which Children exist follow from it and the Definition, and how each is doing is known only to the Runtime. Saved, every value in it is its Schema's encoded side, so that side must be JSON-safe; loaded, it is checked against the code as it is now, and one that no longer fits, or saved before Instances kept data, is refused. A Runtime is made from one, and a History starts from one.
_Avoid_: store, app state, actor system

### Data and change

**Held**:
What an Instance holds at one moment, as its own code reads it: its Model, its State, its Props and its data, each data entry worked out as its status and value. What an Update is given beside its Message, what a Worker's or a Child's Condition, an Operation, `self.get`, `until`, `try` and a View read, and what a selector takes, typed from a Shape as `InstanceOf`. A data entry's `args` read all of it but the data.
_Avoid_: data (that is the field of reads), scope, snapshot (that is the whole app), context

**Model**:
The data an Actor keeps in every State. Always a struct and serializable, described with Schema. An Update gives only the fields that change. Every new Model, from init or an Update, is checked against its Schema, as is every State and Input; one that does not match changes nothing.
_Avoid_: shared, store, context, props

**Props**:
The data a parent hands a Child for as long as it lives, worked out from the parent's Model and State after every Update of the parent. The Child reads it and never writes it: its Update sees it with every Message, its Workers' Conditions read it, and its View draws it. A change runs none of the Child's rules; the Child sees it at its next Message. Only the direct parent hands Props. Never in the History: Replay works it out again from the parent.
_Avoid_: context (Effect's word), controlled input, parameters

**State**:
Which one of an Actor's exclusive situations it is in, with the data that only exists in that situation. An Actor without States has exactly one. An Actor's Model and State together are all of the data it owns; its data entries hold what it reads from outside.
_Avoid_: status, mode, phase

**Data**:
What an Actor reads from outside and does not own, beside its Model, State and Props: whether the browser is online, a row a server holds. Its Shape declares each entry under `data`, by name: the Schema of its value, and the value it holds before any is set, its `initial`, `null` unless given. Its Build says how to read each one: `args`, worked out from the Instance's Model, State and Props, never its data, and `read`, a scoped Effect handed the args and `set`. A one-shot read calls `set` once; one that follows a value calls it each time the value changes. An entry is read as `{ status, value }`, a `DataEntry`, worked out from what the Snapshot keeps and the key its args give now, their canonical JSON: `initial`, holding its `initial`, until a value is set; `ready`, holding the value set for that key; `changing`, holding the value set for another key, once the args change, so a View can dim or hide it. Each read is a Worker the Runtime owns, one per entry, for its key: a key that changes closes the old read and starts one for the new key, and a value set by a read that has stopped is dropped. Reading never runs in an Update, and nothing reads on a server. What a value set is in the History is a Data entry, not a Message.
_Avoid_: resource, fetch, loader (that is a Page's), query (that is outside code asking)

**Transition**:
An Update that ends in a different State than it started in. Leaving a State stops its Workers and its Children; entering one Invokes its Children and starts its Workers. Staying in the same State with new data is not a Transition, though keyed Children still follow the Model.
_Avoid_: re-entry, navigation

**Message**:
A fact that happened, addressed to one Instance: a click, a timer tick, a Command's result. The only way a Model or State changes. Every Message Sent is checked against its Actor's Schema first, and one that does not match is refused at the Send and never reaches Update or the History. Always serializable, so a History can be saved.
_Avoid_: event (XState's word; Kabuki uses Elm's names), action

**History entry**:
One Message as it is played, or one Data entry: for a Message, the Message, the Address it is sent to, its Source and its Time. What a Send or a read's `set` makes, what gives the next Snapshot, and what a Runtime tells whoever subscribes. Kept in a History, it also has a number and the entry before it.
_Avoid_: envelope, event, packet, entry (on its own: the Router's Entry is another thing)

**Data entry**:
The History entry a data entry's read makes when it sets a value: the Address it is for, the entry's name, the key it was read for and the value, as its Schema encodes it when saved, its Source the read, and its Time. Playing it keeps the value and the key and runs no Update, so it Emits nothing and is a Chain of its own. A value equal to the one kept for the same key, by its encoded JSON, makes none, so a read answering the same thing twice adds nothing. A value its Schema refuses is a defect in the read and makes none. Replay and Seek give every value from it, and run no read.
_Avoid_: data message, set message, update (that is the rule)

**Source**:
Who Sent a Message, or set a value: the Instance, and what in it did: its View, a Command by its name, a Worker by its name and key, what it Provides, or a data entry's read by the entry's name, the Source of every Data entry. The same Instance the Message goes to, except for a Message a Capability's function Sends to its Provider, which comes from the Instance whose Command or Worker called it, and an Emit, which comes from the Child that Emitted it, named by the tag of what it Emitted. A Message Sent from outside the tree, by a test, a tool or the server the app runs on, comes from outside, not from an Instance, named by whoever Sent it if it says. Kept with the History entry to show who talked to whom; Replay never reads it.
_Avoid_: sender, origin, caller

**Time**:
When a Message arrived, in milliseconds: from 0 at init, carried on from the Snapshot's Time when a Runtime is made from one or follows one, and standing still while it is stopped. Stamped by the Runtime and kept with the Message, and the Snapshot keeps the Time of the last one. Update reads it, so Replay gets the same answer as the running app. The one clock the app and its History share. It is how long things take inside the app, not a date: a moment in the world, a session that expires or a reminder at nine, is data a Message carries, and a Worker waits for it on the real clock, so it holds across a reload, a Fork and a server starting over. Update never reads the real clock itself, as it reads nothing but its arguments.
_Avoid_: timestamp, now, clock (on its own), date

**Update**:
The pure rule that takes what the Instance holds now, its Model, State, Props and data, a Message and its Time, and returns the fields of the Model that change, the next State, the Commands it asks for and what it Emits. It never sees Capabilities, so Replay can run it with nothing else. Written under `on`, at the top or in a State's block; the State's rule wins over the top one, and a Message with no rule in either is ignored. A Message with no rule anywhere, at the top or in any State, is always ignored, and making its Actor warns of it. The only thing that changes the Model, so whatever is running is readable from it.
_Avoid_: reducer, handler

**Emit**:
What a Child tells its parent: a tagged value its Update returns under `emit`, checked against the `emits` its Shape names. The parent's slot for the Child turns each one into one of the parent's own Messages, given the Child's key, and the Runtime Sends it to the parent right after, played before any Message already waiting; it is in the History as its own entry, its Source the Child. One the slot does not turn is not heard, so a Child fits any parent. Between a parent and its own Child; what any Actor further down may need is a Capability.
_Avoid_: output, event, callback

**Chain**:
One Message and the Emits it set off, played together: an entry whose Source is not an Emit, and every Emit entry right after it, the Child's before its parent's, depth first. Read from the History's order alone; nothing about it is kept. A Command's answer, a Worker's Send, a View's and one from outside each start their own.
_Avoid_: cascade, causal chain, trace, flow

**History**:
What happened to an app, kept beside it by whoever wants it: the Snapshot it starts from, a tree of History entries after it, one per Message or value a read set, each pointing to the entry before it, and the Head the next one grows from. A Runtime knows no History: it tells whoever subscribes the entries it played, which are added to one, and a Snapshot read from a History is one a Runtime can follow. What came of a Message is worked out from the Snapshots before and after it. Replay needs only the start and the entries on the way to an entry. Its entries are a plain list, so one Instance's are a filter by the Address they were sent to. Saved and given back, it is where an app carries on from, on a server, at build time, after a reload, or after its code changed. Keeps as much as its Window says.
_Avoid_: log, journal, event store

**Window**:
How many entries a History keeps on the Head's Branch, counted back from the Head: a hundred in a browser App. Keeping everything is a choice, never a default. Whoever keeps the History says it, and can change it at any time; a smaller one Compacts at once.
_Avoid_: limit, cap, retention, max size

**Compact**:
Fold every entry before the Window into the History's start: the start moves forward to the Snapshot right before the oldest entry kept, and the entries kept keep their numbers. What is not on its way to the Head and did not grow from there is gone, other Branches included. What the folded Messages did is kept only as that Snapshot, so code changed later never plays them again.
_Avoid_: prune, trim, truncate, garbage-collect

**Head**:
The History entry the next Message goes after: it moves to each new entry, and a Fork moves it to any earlier one, or to the start, so the next Message grows a new Branch.
_Avoid_: cursor, current, tip

**Branch**:
One line of entries from the History's start to an entry nothing has followed yet: a Fork to an earlier entry begins a new Branch beside the old one, which stays in the History. Time on a new Branch carries on from the entry it starts from.
_Avoid_: fork (as a noun for the line), timeline, run, session

**Replay**:
Rebuilding the app right after one History entry from the History's start and the entries alone: each Message with its Time through Update, handed to the Instance at its Address, and each Data entry's value kept with its key. A Message for an Instance that is gone is dropped, as it was when it was Sent; Replay never Invokes an Instance the Messages did not. Props are worked out again from each parent. A Message that no longer fits its Actor's Schema is warned of and skipped. No Capabilities, Workers, reads or Commands run.
_Avoid_: rehydrate, rebuild, preview

**Step**:
The app right after one History entry, or at the History's start: its Time and its Snapshot, and nothing else. What a Seek draws. Nothing between two Messages is a Step.
_Avoid_: index, tick, position, replay (the way a Step is made)

**Change**:
What changed between two Snapshots, per Address: an Instance added or removed, with its data; its State before and after; each Model and Props field before and after; each data entry whose status or value differs, before and after, as it is read; and the Workers its data now asks for or no longer does. Worked out by comparing them, skipping what is the same object in both, so one Message's Change, its Snapshot before and after, is cheap. Never kept: a Message and the Snapshot before it always give the same one.
_Avoid_: diff, patch, delta, effect

**Seek**:
Looking at any History entry, on any Branch, as a Step, while the Runtime stays where it is: running, or stopped. Nothing runs and nothing can be Sent to what it shows. Which entries a Seek can go to next is the History's to say: the one before, the ones that follow, and the last entry of every Branch.
_Avoid_: replay, rewind, go to

**Fork**:
Moving the History's Head to an earlier History entry, or to its start, and having the Runtime follow the Snapshot there, so the next Message grows a new Branch from it. No Command runs again: a Command belongs to the Message that asked for it, so work that must go on in a State is a Worker. Always the same Runtime; the old Branch stays in the History.
_Avoid_: rewind, restart, branch (the line it grows is the Branch)

**Time Travel**:
Drawing the app at a Step it Seeks: every Message up to it is played, and the app is drawn at that Message's Time. The Runtime stays where it is underneath, and nothing can be Sent from the past; going on from there is a Fork.
_Avoid_: undo, rewind, snapshot history, pause

### Work

**Command**:
An errand an Update asks for: made once, outside any Update, as a name, the Schema of its args and an Effect run from those args; an Update asks for it with its args. It ends with at most one Message, Sent to its Instance, and turns its own failures into that Message. Fire and forget: never in the History, never replayed. For work with nothing to show while it runs: replace the URL, tell a cache, call a Capability. It gets Capabilities from Effect. Nothing stops it but its Instance stopping; work that must be stopped, show progress, or survive a stop is a Worker.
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
What the running app's work is doing now, read from its Runtime alone: each Worker, and each read by its data entry's name and key, waiting for the Capabilities above it, running, finished or failed, with its failure and the Time it started; each Command still running; each Provide building, built or failed; and the latest failures, kept after their Instance stops. Never in a Snapshot or a History, so a past Step has none.
_Avoid_: status, health, runtime state, diagnostics

**Settled**:
No Command running, no Provide building and no Worker or read waiting: the app has done what it was asked, though a Worker may Send, or a read set a value, again at any time. What a tool waits for after a Send; an empty Mailbox is not it, since the Mailbox drains before a Send returns.
_Avoid_: idle, quiet, done

**Operation**:
A request outside code makes of an Instance, and the response it gets: the Actor's contract with the world outside it. Declared in its Shape with what it is asked with, what it answers, one `result` or a `stream` of values, and, if named, its `error`, each a Schema; answered by a function at the top of its Build, never in a State, returning an Effect, or a Stream for one that streams. It reads its Instance and the Capabilities the Actor Requires, Sends its Instance Messages, learning what became of each, and waits `until` what the Instance holds passes a test. It changes the Instance only through those Messages, which the History keeps as Sent by it; its answer is never in the History. It is askable in every State, and runs until it answers, its asker stops waiting, or the Instance stops. Asked only from outside the tree, through a live Instance; a Parent, a View and a descendant never ask. Its args, its answer, each value of its stream and its failure are checked against their Schemas. Asked of an Instance that has stopped, or while the Runtime is stopped, it fails with `Stopped`.
_Avoid_: query (for this, since a Query is a cached read), ask, probe, request handler, RPC, call, method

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

### Queries

**Query (cached read)**:
One named, cached read from outside, as `Query.make` makes it at `@kestack/kabuki/query`: its name, the Schemas of its args, its success and its error, the Effect that answers it, and how long an answer stays fresh and is kept. An Actor reads it through `data`: its Shape names the entry with `result`, whose `initial` is `Pending`, or its placeholder when that needs no args, and its Build follows it with `follow`, its args worked out from what the Instance holds. Its answer is a QueryResult, shared through the Query cache. Core's own door for outside code, which was a Query too, is an Operation.
_Avoid_: loader (that is a Page's), fetch, resource, request

**QueryResult**:
What a reader of a Query is set, TanStack Query's status and fetch status in one union: `Pending`, no value yet, a `data` entry's `initial`, and set only after the Query cache is cleared; `Success`, its value, when it arrived, and whether it is loading again behind it, a placeholder or stale; `Failure`, its typed error or a `QueryDefect`, the last answer if any, whether it is trying again, and how many tries in a row failed. A defect in `run`, a die, a throw or a rejected promise, is a Failure too, its error a `QueryDefect` with its message, and reported besides; a page's Query turns one into its own failure, so a page never sees a `QueryDefect`. It has a Schema, from its Query's, so a Snapshot keeps it.
_Avoid_: status, state (that is an Actor's), loading

**Query cache**:
Every Query's answers, one entry per Query and key, its name and the canonical JSON of its encoded args, kept in the browser outside the Snapshot: a Capability, `QueryCache`, provided once. Every reader of a key shares its entry and one fetch at a time; a copy younger than its `staleTime` is shown and not fetched, an older one shown stale and fetched behind it. A key no one reads is dropped its `gcTime` after its last reader goes, and the least recently used past `maxEntries`, never one being read, fetched, seeded or prefetched and not read yet; with `maxEntries` 0, nothing no one reads is kept, a key going as its last reader leaves. A Query with `persist` keeps its answers in a store, read back when the cache starts. In a page a server drew, it is filled from each Page's `data.loader` before the first read starts, its answer as arrived when the server's Loader answered, or its failure: fresh for the reads that start as the page hydrates, whatever its Stale time, so hydrating fetches nothing. Commands steer it, each ending with no Message and each also an Effect: reload, prefetch or set a key, reload every key some tags name, and clear it all, as a sign-out does, every reader of a key set `Pending` until its new answer lands. A patch, a function, is no Command's args: a Mutation lays it, or an Effect applies it.
_Avoid_: Data cache (the Router's, before a Loader was a Query), store, query client

**Mutation**:
One write, as `Mutation.make` makes it: a function from its args to an Effect, run inside a Command, a Worker or another Effect, so an Actor learns nothing new. Run, it lays its optimistic patches over the Query cache at once, its own layer, so every reader of those keys shows them; on success it reloads the keys its tags name and takes its patches off as the answers land; on a failure or an interruption it takes them off at once. Whether it is running is its Actor's State, so the History shows it.
_Avoid_: action, command (that is an errand an Update asks for), write request

### Routing

**Route**:
One typed place in the app, with its params and query: what a URL means once it is read, one tagged value per level. Every URL reads as exactly one Route, and a URL that names no place reads as the not-found Route rather than failing. Held once, by the Router, and handed down as Props.
_Avoid_: page, path, location, screen

**Router definition**:
The app's `router`: every Route of the app, read down from the root Page's Shape through the Pages under each, and how the Router behaves in the browser. The same definition makes each Route, reads a URL into a Route, writes a Route back as a URL, and says each place's Metadata, so none of them can disagree. Made from Shapes alone, so any Build may import it to move the app; it runs nothing, the Router Actor does.
_Avoid_: route table, route map, Routes (its old name)

**Page**:
An Actor with a place in the URL, with its own Model, States, Messages, Children, Workers and data. Its Shape says where it is, the Schema of what its Loader gives as `loader`, the tags that answer names, and the Shapes of the Pages under it; its Build says how it behaves and names the Build of each Page under it. One Actor: nothing is written around it. It takes no Input: it exists before its data, and is handed its params and its query as Props. Its Loader's answer is its `data.loader`, its Query's result, which Kabuki reads for it, so its own `data` may not name `loader`; a Page with no Loader has none. Its Loader as a Query is `TaskPage.query`, made when its router is made, for any Actor to read, reload or patch, and for a Mutation to name. The Pages under it are its Children, there while the URL names them.
_Avoid_: route component, screen, view (a Page's View is a View)

**Place**:
Where a Page sits in the Router definition, named by its keys from the root, dotted: `Blog.Post`. Its Page's Query is named after it, and its Loader is written under it. Not an Actor: there is no Actor around a Page.
_Avoid_: route actor, wrapper, loader actor

**Status**:
Gone: what a Page's data was, loading, failed or ready, handed down by the Router as a Prop. A Page reads its `data.loader` now, a QueryResult whose `Pending`, `Failure` and `Success` say what Status did, and whose `fetching`, `stale` and `at` say what its `refreshing` and `info` did.
_Avoid_: status (for a Page's data: say its `data.loader`), loading state

**Router**:
The one Actor routing adds, above the root Page, made from the Router definition: it holds the app's history, as entries and where it is in them, holds a Move up to its delay, 150 ms unless said, while the Query cache loads the Pages it brings, and is sent every Move. A Page that is still loading when the Move lands shows it until its answer comes. The delay is timed by its Workers and lands as a Message, so a Replay draws it the same. It holds no data: each Page reads its own `data.loader`. It follows a Redirect a Page's Loader answers, during a Move or behind a Page on screen, which the Page never sees. It needs the Query cache in the browser, which Start provides. The only thing in an app that knows about URLs.
_Avoid_: navigator, history (Kabuki's History is another thing), router (the Router definition)

**Data cache**:
Gone: the Router's own copies of the data each place loaded. A Page's Loader is a Query, and its answers are kept in the Query cache like any Query's: one cache, one Stale time, one way to reload.
_Avoid_: data cache (say the Query cache), back cache

**Stale time**:
How long a Page's Loader's answer stays fresh in the Query cache after it arrives, its Query's `staleTime`, said on a dynamic or client Page and inherited by the Pages under it, the Router's unless said, none unless the Router says. A fresh answer is used and not loaded again, by a Move or a Preload alike, and what a server drew is fresh as its page hydrates, then counts from when it arrived; an older one is shown, stale, and loaded again behind it; an answer that landed within the Router's delay, as the one a Move waited for, is not loaded again as its Page starts reading it. A static Page's answer is fresh until the next deploy, and a Reload ignores it.
_Avoid_: max age, freshness, cache time, GC time

**Preload**:
A Message asking the Router to prefetch the Query of every Page with a Loader on a Route the app may move to, and load the code of their lazy Views: from a link on hover or once in view, or from an Update. Nothing comes back.
_Avoid_: prefetch

**Reload**:
Loading the Query of every Page on screen again, its data shown meanwhile: after a save, or to retry a Page that failed. The Pages, their Models and States, stay. A Mutation that names a Page's tags does the same for the Pages it names. A Reload anew is for when what the data belongs to changed, as the signed-in account: the data shown is no one's any more, so the Query cache is cleared. The Router holds it as it holds a Move, the data shown until its delay at most, then each Page with a Loader is made again and shows it is loading; one whose new answer came in time stays, showing it. A Move made meanwhile loads that data anew too.
_Avoid_: refresh (a browser's), invalidate, revalidate

**Navigation**:
The Capability the Router Provides to everything below it: functions to push a Route, replace it, go back or forward, Reload and Preload, each one Message to the Router, with its Source. Moving between Pages is a Child coming and going under a Page, never "a navigation".
_Avoid_: router (the Actor), history

**Move**:
The last change of the Router's current entry: where from, where to, and how, a load, push, replace, back or forward. What a Page's enter and exit animations read.
_Avoid_: transition (Kabuki's Transition is another thing), navigation

**Entry**:
One step of the Router's history: a Route, and the key the Router gives it, so Back and Forward land on an Entry it knows. A push makes a new one after the one shown; a replace makes a new one in its place, with a key of its own; a Reload keeps it.
_Avoid_: history entry (Kabuki's History is another thing), location, state

**Scroll restoration**:
Where the window and every element the user scrolled were, kept under the Entry they were scrolled on and put back when the app returns to it, as TanStack Router does: a new Entry starts at the top, what stays on the page keeps where it was, and a move can say to leave it all as it is. Kept outside the Snapshot.
_Avoid_: scroll memory, scroll area, scroll position

**Redirect**:
Going somewhere other than the URL asked for, in place of it, so Back never returns to it. Written in the Router definition for a URL that is never a place, for good; or said by a Loader, to a Route of the app or a URL outside it, for this visitor, and for good only if it says so. A URL that reads as a Route but is not how that Route is written is replaced the same way.
_Avoid_: guard, forward

**URL**:
Where the app is, as the live Router writes it into its Adapter: a Command per move, and nothing when the browser already shows it. Time Travel never touches it: a past Step is a drawing of the app, and the move that led there is one Message on the Timeline.
_Avoid_: location, address (an Instance's Address is another thing), sync

**Adapter**:
Where an app's URL lives: in memory, the default, so any app routes without touching a URL; in the browser's own history; or in TanStack Router's, for an app on a TanStack Start catch-all route. Given in the app's Layer; the Router definition and every Actor are the same whichever it is.
_Avoid_: backend, driver, host, mode

**Metadata**:
What a place says about itself to the browser and to search: its title, description and the tags that link and share it. Written on the Page, from its params and its data once there, so a server works it out before it draws; a View never writes it.
_Avoid_: head (the History's Head is another thing), meta, SEO, document

**Loader**:
How a place gets its data: one server function per Page that declares a `loader`, written with the options of its Render Mode. A static place's is given its path params alone, and one whose path names params lists its Paths too; a dynamic or client place's is given its query and the request as well. A Page that declares a `loader` and has no Loader is a type error. In the browser it is the Page's Query, `TaskPage.query`: asked with the same params, it asks the server's Loader, through the Loader RPC or the Static Data, and its answer is the Page's `data.loader`. On a server, or at the build, Start runs it before it draws and sets `data.loader`, so the Page is first drawn ready. Loaders never wait on one another: a Page and the Pages under it load side by side. A Loader that fails says the place is not found, a `PageFailure` its Page draws, or Redirects, which the Router follows; one that breaks fails its Page alone. Only a Page's Loader runs on a server: any other read is an Actor's `data`, read in the browser.
_Avoid_: fetcher, data function, middleware

**Paths**:
Every path a static place is at, said beside its Loader by a place whose own path names params, each with every path param down to it. Only a listed path is drawn at the build; any other is not found. A static place with no params of its own lists none: it is wherever the Page above it is.
_Avoid_: static params, entries, routes to prerender

**Render Mode**:
When a Page's data is first known, and so where the Page is first drawn: static, at the build, the same for everyone until the next deploy; dynamic, at each request, on the server; client, in the browser alone, the server sending the Page loading. Each is later than the one before, and a Page is never drawn earlier than the Page above it: an app starts static, a Page says only dynamic or client, and the Pages under it inherit it. So a URL is first drawn as its deepest Page says. Only the first drawing differs: after it, every move happens in the browser.
_Avoid_: SSR, SSG, CSR, strategy

**Static Data**:
What a build keeps of each static place: its Loader's answer at each of its Paths, the same for everyone and never changed until the next deploy. The static Pages are drawn from it at the build, the browser reads it on a move, and the server reads it for a static place above a dynamic one, so a static Loader runs once per build and never for a request. Anything in front of the app may keep it for good.
_Avoid_: data file, payload, the Data, static props

### Drawing

**View**:
How one Build is drawn: a React component that reads the Model, State, Props, data and current Children of one Instance, and can only Send. A parent's View hands it nothing but where to draw. A parent's View can also read its own Children's Model, State, Props and data, to draw them, but never Send to them. One function draws every State, so a Transition keeps the DOM, and an Instance that has stopped is drawn with its last data while it leaves the page. It never sees Capabilities, so it draws a Replay exactly like the live app. Kept apart from the Actor, so the same Actor can be drawn more than one way or not at all.
_Avoid_: render, template, component (on its own)

**Send**:
Hand a Message to an Instance: it is played at once, as one History entry. The only thing a View can do besides drawing; Workers and Commands can Send only to their own Instance. Code outside the tree can Send to any live Instance it reached through the Runtime, and learns what became of the Message: handled by a rule, ignored with none for it in that State, queued behind one being handled, or refused, the Instance gone, the Runtime stopped or the Message not matching its Schema.
_Avoid_: dispatch, emit, trigger

**Host**:
What the Runtime gives the Instances it runs: a way to Send to any Instance, the Time, and the Capabilities of the app's Layer. Only the Runtime holds a Host; an Instance's own Workers, Commands and Provides can Send only to it.
_Avoid_: self, context, environment

**Runtime**:
A Snapshot kept alive: what an app runs as, one per app. It holds the Snapshot and no other data, and runs the work that Snapshot asks for. It runs from the moment it is made, from a Snapshot or from the root's Input: every Message Sent gives the next Snapshot and is played at once, its Commands run, and the Workers, reads and Provides the Snapshot asks for run. Handed a Snapshot, it Follows it. Stopped, all of that stops and a Send is refused; started again, the work starts from the Snapshot's data and no past Command runs. Made stopped, it runs nothing until it starts. It keeps no History: it tells whoever subscribes the entries it played. In a browser it is made when the app is first mounted and let go when the last drawing goes; on a server it can run with no drawing at all, for as long as the process lives.
_Avoid_: store, engine, interpreter, actor system, live, preview

**Follow**:
What a Runtime does with each new Snapshot, the one a Message gave or one handed to it: every live Instance is told its part of it, from the root down, and changes only what differs. An Instance whose part is the same as before is skipped with everything below it; new data reaches its code and starts and stops its Workers by their Conditions, and a read whose key changed starts again for the new one; a new State ends what the old one held and starts what the new one holds; a Child that is gone stops, and a new one starts. Work both Snapshots ask for is not touched. Asked to restart, all work stops and starts again from the Snapshot. A Snapshot handed in runs no Command.
_Avoid_: reconcile, sync, restore, jump

**App**:
An Actor tree with its Layer, made into one React component: it makes one Runtime for every mount, keeps the app's History beside it, and draws the Runtime's Snapshot, or the Step it Seeks. Each View draws its Instance from that Snapshot; a Send from a Step is dropped.
_Avoid_: stage, root, provider

**Attachment**:
A function Kabuki calls with each App's running Runtime when it starts in a browser, which returns how to stop it; Kabuki calls that when the Runtime stops, at the last unmount or a hot reload. Given through the `attach` option, it is how something outside the app, such as a devtool, runs beside it without Kabuki knowing what it is.
_Avoid_: plugin, hook, extension

### Serving

**Start**:
What makes an app's first drawing: for a URL, it reads the Route, runs each place's Loader, sets each Page's `data.loader` from its answer and draws the result in the Document, with the Snapshot beside it, so the browser carries on from it, its Query cache filled from those answers. Nothing else reads on a server. A static Page it draws at the build, with its Static Data kept beside it; any other, on the server, at the request. Never runs a Runtime: what it draws is pure. Serves the Loaders to the browser for every move after.
_Avoid_: framework, server, SSR

**Document**:
The page's HTML around the app, written once: where Start puts the Metadata, the styles and the scripts, and where code that must run before the first paint is written inline. Given no data, so it is the same for every Render Mode.
_Avoid_: shell, layout, root, html

**App Shell**:
The Document with no app drawn in it, the same for everyone until the next deploy, so the build writes it as a file: it shows what `Start.app({ loading })` says until the browser has drawn the app in it at its own URL, every place loading. What something in front of the app, such as a service worker, answers a page with; under a client root, it is what the server answers every URL with.
_Avoid_: shell page, skeleton, empty page

**Pages**:
What Start tells anything in front of the app about it: every Page with its path, whether its path has params, and how its first drawing is made, static, dynamic or client, worked out from the Render Modes of the places on its path; and where the App Shell is. Served by Start, from the Routes, so it cannot disagree with them.
_Avoid_: sitemap, route manifest, page list

### Seeing the app

**Timeline**:
The Inspector's bar for picking the Step shown: every Step on the Branch in view, in order. Picking a Step Time Travels the app, Now goes back to the Head, and a Fork carries on from the Step shown on a new Branch.
_Avoid_: history, message list, scrubber

**Branch in view**:
The one Branch the Timeline and the Inspector walk, from the History's start to its latest entry: the Head's, until another is picked. A Step before a split is on every Branch that grows from it, so picking it keeps the Branch in view.
_Avoid_: selected branch, active branch

**Inspector**:
The one way to look inside the app, in DevTools or beside the app in its page. Running: the Snapshot at the Step shown, every Instance a card on a canvas to pan and zoom, joined to its parent by a line that says its Condition, with the Timeline under it. A card opens to its State, Model, Props and Workers, and its Actions, every Message its Actor takes now, to Send to the app; as many open at once as the reader likes. The Step is compared with the one before it: what it started or changed is marked on its card, and the card its Message was for opens. World, while the app has a FakeWorld: each Fake's state and its controls, to run; Stories, a tab beside World while the FakeWorld has Stories, to play one. Laid out by its own width: World and Stories beside the Board when it is wide, slid over it when it is narrow. Defined in the [DevTools Kabuki context](../../devtools/devtools-kabuki/CONTEXT.md).
_Avoid_: devtools (the repo's DevTools is another thing), debugger, panel, stage

### Faking

**Fake**:
One service pretended in a browser, in plain Effect, as `Fake.make` makes it: its name, its state, the facts it knows, as a Schema, with where it starts, its controls, and its Layer, the service the app uses, built over the state and watching it. Each control is one thing a person or an agent may do to it: the Schema of its payload, and what it does to the state, or the reason, a person can read, why it cannot. A description: it holds no state, and knows no Actor, DevTools or RPC.
_Avoid_: mock, stub, Actor (a Fake runs none), edge

**FakeWorld**:
An app's Fakes together, each named once, as `FakeWorld.make` makes them: one Layer of every Fake's service, every Fake as it is now as a Stream, and one way to run a control by its Fake's name and its own, its payload decoded by its Schema, saying `'done'` or why not. It keeps nothing: each build of its Layer starts every Fake from its `initial`, or from where `start` says, in that build's Scope, and the world ends as the Scope closes. Built twice, each build is a world of its own, and what is shown and controlled is the latest one still open. A build made to play a Story is told so, `Playing`, which each Fake's Layer may read: one that remembers its state across page loads loads none of it then, so the Story starts where it says. It holds the app's openings: only the file that makes it imports Stories, so they never reach a production build.
_Avoid_: fake mode, sandbox, environment, saved world

**Story**:
One moment in an app's life in fake mode, as `story(name, { steps, expect, next })` makes it from `Story.for(Actor)`: what happens, and what must then be true. An opening's name says how the app is opened, and every other name is one thing that happens next, in the present tense, so one path reads as a story: "Opens Connect for the first time, then the sign-in service goes down, then chooses Google." A Story has at most three next Stories; more go under the change in the world they share. Its steps are the only way it acts: a Message Sent to its Instance or one of its Children, or a Fake's control run by name; it never sets a Fake's state. Its `expect` is one test of its Instance, typed by its Actor and narrowed by `_tag`. Its `next` is what may follow: its Actor's Stories, and a Child's own, placed by slot, and key for an `each`, which are played on that Child's Instance and never name their parent. Stories form a tree that follows the Actor tree, from the root Actor's openings, the ways the app is opened: the first time, offline, with a slow sign-in. An opening's steps run on the world before the app starts, so they are controls alone, and the app is started after them. Every other Actor's Stories are a list of what may happen once it exists. Its id is the path of names from its opening, each a slug, a Child's slot and key between: `opens/signs-in-as-ada/account/picks-a-nickname`; siblings, and openings, share none.
_Avoid_: scenario, fixture, test case, Story (laymos's, which tells a project to its reader), state (a Story stands in no State: it checks one)

**Stage**:
Where a Story is played: a FakeWorld, and a way to open the app on a new build of it, as a page load would: the last Runtime and its build let go, the world built again and told it is `Playing`, the opening's controls run on it, then a new Runtime from init, made stopped, for the play to start. A browser's is `Story.stage`, which reopens the app with its Attachments still attached; a test's is `Story.headless`, with no browser, from the root Actor, or a routed app's Router View at a URL. Either way an opening plays on the first Instance from the root down that is of its own Actor, so a routed app's are played on its page.
_Avoid_: harness, environment, sandbox, Inspector

**Report**:
What playing a Story says, as plain data a tool can send: each Story on the path, root first, each of its steps with whether it ran and why not, and whether its `expect` held, failed, was skipped or was none; and the first failure: the Story, the step or its `expect`, why, a Message refused, a Child not there, a control refused, or the `expect` that never held, and the Address of the Instance it failed at. Playing first opens the app on its Stage, then plays each Story on the path, each step once the app is settled, and checks each `expect` once the app has settled after its steps, then on each later Snapshot until it holds or the time is up, so a State the app only passes through is never seen; once played, the app is whoever's to drive.
_Avoid_: result, test result, log
