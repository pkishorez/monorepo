# DevTools Kabuki — Context

How a running Kabuki app shows up in DevTools: it connects as a Kabuki
Session and answers its calls, and DevTools, its CLI and the Panel in
the page ask it only through them. Kabuki's own words (Snapshot,
History entry, Step, Head, Instance, Path, Runtime, Seek, Fork,
Time Travel, Timeline, Source, Change, Chain, Work report,
Settled, Fake, FakeWorld, Scene) are defined in the
[Kabuki context](../../foundation/kabuki/CONTEXT.md); DevTools' in the
[DevTools context](../devtools/CONTEXT.md).

## Language

**Kabuki Session**:
One running Kabuki app connected to DevTools, under a name unique among the live ones. Two Apps in one tab are two Kabuki Sessions. It asks for a name, the page's `?kabuki-session`, else the one it is given, else the one this tab used before, else a readable one made up; DevTools answers the final one, with `-2`, `-3` added on a clash. Naming is the wire's business, not one of the calls. The app dials DevTools, then answers over that socket; DevTools keeps a Kabuki Session in memory while its socket is open, and lists it as left for a minute after. Always "Kabuki Session", never bare "session": Session already means an Account's Session.
_Avoid_: tab, connection, client, session (on its own)

**Environment**:
Where a Kabuki Session runs, as DevTools lists it: the one `connect` is given, else the page's host (`localhost:5173`, a tunnel's host), else `default`, as on a server. Names stay unique across Environments.
_Avoid_: host, origin, stage

**The calls**:
Everything the Panel asks of one Kabuki Session, behind the `KabukiSession` Service: `outline`, `actions`, `mark` and `send`; `world`, `control`, `startOver`, `scenes` and `play`; `link`; and, for an agent, `history`, `step` and `look`. Answered in the page straight against the app and its FakeWorld, with nothing serialized, or through the DevTools Server, which passes each call to the tab over one RPC group; the two answer alike. The tab computes every answer, since only it has the Actors' code. An Instance is named by its Path, sent as `address`; every value of the app's own is sent as its Actor's Schemas encode it, trimmed where it is long, and taken back the same way: a Message or a control's payload arrives as plain JSON and the tab decodes it. A value is shown, in the Panel and to an agent alike, by one printer, as indented `key: value` lines.
_Avoid_: Api, protocol, endpoint, methods

**History**:
The History as `history` streams it: each entry sent once, after a cursor the caller holds, an epoch and an id. An entry is light: who Sent what to whom, its outcome, and whether it changed anything; what it did is its Step. Each batch says where the app is now, its epoch, the entries after the cursor and the entries the History's start is followed by now; a caller keeps only the entries that grow from those, so a Compacted History needs no new epoch. The epoch changes when the History is no longer what was sent and more, as when it is started over, reopened or Forked; a batch in a new epoch holds every entry kept, and replaces what the caller held. The entries are one line: each entry's parent is the one before it.
_Avoid_: feed, log, timeline (that is what the docs site draws from it)

**Recorder**:
The History of one app, kept beside it in the page: the Snapshot it started from and each entry its Runtime played after, numbered, in one line. One per app, made as the app mounts. It follows a start over or a reopen with a new start, folds its oldest entries into its start past its window, Seeks and Forks by replaying entries on a Snapshot Runtime, and drops the entries after the one it Forks from. Kabuki keeps no History of its own.
_Avoid_: log, history buffer, tape

**Step**:
One Step as `step` answers it: the tree of Instances after it, each with its Path, Actor, slot, key, State's tag, the Workers it wants and what it Provides; the Message it played, encoded, with the Commands it asked for, none at the History's start; and its Change, worked out in the tab by replay. At the Head, also the Work report, known only there.
_Avoid_: snapshot (that is Kabuki's whole value), frame

**Look**:
One Instance at one Step, whole, as `look` answers it: its State's data and Model as its Actor's Schemas encode them, not trimmed, its Props, its Actor's description and States, the Workers it wants, live only at the Head, what it Provides, and the Messages it takes, from its State or always, each with its payload's Shape.
_Avoid_: graph, node, detail

**Scene**:
Kabuki's Scene, as `scenes` lists it, from each of the app's openings: its id, the path of slugs from its opening's, a Child's slot between; its name; its depth; its parent's id; and the Actor it is played on, depth first. `play` plays the path to one by its id: the app opened anew, as a page load would, on a world built again, its opening's controls run first, then each Scene's steps run and its `expect` checked, and answers the Report, each Scene on the path with each step and whether its `expect` held, and the first failure, or `SceneRefused` when the app runs no FakeWorld, has no Scenes or no Scene has the id. The app is then whoever's to drive. Scenes exist only in fake mode.
_Avoid_: scenario, fixture, preset

**Shape**:
One plain description of a Schema's encoded side, which a form reads to fill one: text, a number, a switch, a choice of literals, a struct of fields, each with its name, whether it is optional or nullable, and its description, an array, or else JSON, named in words. Every Message's payload, every State's data, a Model, Props, a Fake's state and each control's payload have one. Not an Actor's Shape, which is Kabuki's word for what `Actor.define` gives.
_Avoid_: schema (that is the Effect value), form, type

**Attachment**:
A function Kabuki calls with each app it starts, which returns how to stop it; given through the app's `attach` option. `connect` makes one.
_Avoid_: plugin, hook, extension

**Panel**:
This package's DevTools, a Kabuki app of its own named `Devtools`, that reads and moves one Kabuki Session only through the calls, so it is the same over the app, placed in its page, and in DevTools. Tabs: Scenes, World and Inside, and Remote over the app in its page. Minimized, half or full on a phone; a column on a desktop; inline, it fills what DevTools gives it.
_Avoid_: drawer (the Panel's own drawer is the one over it with an Actor's actions), inspector, debugger, viewer, dock

**Scenes tab**:
The app's Scenes, each opening a card with the Scenes that follow it, and one line saying where the app is: at a Scene, or moved on from it once anything else changed the app or its world.
_Avoid_: scenes panel, scenarios

**World**:
The tab with every Fake in the app's FakeWorld, each a card with its state now and its controls, which change the world under the app as it is.
_Avoid_: Fake world, fake panel

**Inside**:
The app's live Instances as a tree, each with its State and how many of its Actions can run now, `n/m`. A row opens and closes; its Actions open in a drawer over the Panel.
_Avoid_: outline (that is the call), map, board, canvas, graph

**Action**:
A Message a person may Send to an Instance from Inside: one its Actor describes, under its `title`, or its tag in words. One its State does not take is under Not now, faded, saying which State takes it; one that takes values it cannot offer as buttons asks for them in a Dialog.
_Avoid_: command, button, control (a Fake's word)

**Box**:
The outline drawn on the page around one Instance, with its name, where its View put its `root`. It goes when its target is tapped again.
_Avoid_: highlight, overlay, marker

**Embedded**:
A page DevTools opens to show the app beside its own Panel, marked by `kabuki-embedded=1` in its address, which `askingFor(page, name, { embedded: true })` adds. `KabukiDevtools` draws no Panel there.
_Avoid_: iframe mode, headless

**Remote**:
The tab that says whether DevTools sees the app: connected, with its name and its page there, looking, or off.
_Avoid_: connection, sync
