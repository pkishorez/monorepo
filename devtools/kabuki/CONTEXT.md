# DevTools Kabuki — Context

How a running Kabuki app shows up in DevTools: it connects as a Kabuki
Session and answers the ten calls, and DevTools, its CLI and a panel in
the page ask it only through them. Kabuki's own words (Snapshot,
History entry, Step, Head, Instance, Path, Runtime, Seek, Fork,
Time Travel, Timeline, Source, Change, Chain, Work report,
Settled, Fake, FakeWorld, Story) are defined in the
[Kabuki context](../../foundation/kabuki/CONTEXT.md); DevTools' in the
[DevTools context](../devtools/CONTEXT.md).

## Language

**Kabuki Session**:
One running Kabuki app connected to DevTools, under a name unique among the live ones. Two Apps in one tab are two Kabuki Sessions. It asks for a name, the page's `?kabuki-session`, else the one it is given, else the one this tab used before, else a readable one made up; DevTools answers the final one, with `-2`, `-3` added on a clash. Naming is the wire's business, not one of the ten calls. The app dials DevTools, then answers over that socket; DevTools keeps a Kabuki Session in memory only while its socket is open. Always "Kabuki Session", never bare "session": Session already means an Account's Session.
_Avoid_: tab, connection, client, session (on its own)

**Environment**:
Where a Kabuki Session runs, as DevTools groups them: the one `connect` is given, else the page's host (`localhost:5173`, a tunnel's host), else `default`, as on a server. DevTools lists Kabuki Sessions by app, then Environment; their names stay unique across both.
_Avoid_: host, origin, stage

**The ten calls**:
Everything a panel asks of one Kabuki Session, behind the `KabukiSession` Service: `history`, `step`, `look`, `preview`, `fork`, `send`, `world`, `control`, `stories` and `play`. Answered in the page straight against the app and its FakeWorld, with nothing serialized, or through the DevTools Server, which passes each call to the tab over one RPC group; the two answer alike. The tab computes every answer, since only it has the Actors' code. An Instance is named by its Path, sent as `address`; every value of the app's own is sent as its Actor's Schemas encode it, trimmed where it is long, and taken back the same way: a Message or a control's payload arrives as plain JSON and the tab decodes it. A value is shown, in the panel and to an agent alike, by one printer, as indented `key: value` lines.
_Avoid_: Api, protocol, endpoint, methods

**History**:
The History as `history` streams it: each entry sent once, after a cursor the caller holds, an epoch and an id. An entry is light: who Sent what to whom, its outcome, and whether it changed anything; what it did is its Step. Each batch says where the app is now, its epoch, the entries after the cursor and the entries the History's start is followed by now; a caller keeps only the entries that grow from those, so a Compacted History needs no new epoch. The epoch changes when the History is no longer what was sent and more, as when it is started over, reopened or Forked; a batch in a new epoch holds every entry kept, and replaces what the caller held. The entries are one line: each entry's parent is the one before it.
_Avoid_: feed, log, timeline (that is what the Inspector draws from it)

**Recorder**:
The History of one app, kept beside it in the page: the Snapshot it started from and each entry its Runtime played after, numbered, in one line. One per app, made as the app mounts. It follows a start over or a reopen with a new start, folds its oldest entries into its start past its window, Seeks and Forks by replaying entries on a Snapshot Runtime, and drops the entries after the one it Forks from. Kabuki keeps no History of its own.
_Avoid_: log, history buffer, tape

**Step**:
One Step as `step` answers it: the tree of Instances after it, each with its Path, Actor, slot, key, State's tag, the Workers it wants and what it Provides; the Message it played, encoded, with the Commands it asked for, none at the History's start; and its Change, worked out in the tab by replay. At the Head, also the Work report, known only there.
_Avoid_: snapshot (that is Kabuki's whole value), frame

**Look**:
One Instance at one Step, whole, as `look` answers it: its State's data and Model as its Actor's Schemas encode them, not trimmed, its Props, its Actor's description and States, the Workers it wants, live only at the Head, what it Provides, and the Messages it takes, from its State or always, each with its payload's Shape.
_Avoid_: graph, node, detail

**Story**:
Kabuki's Story, as `stories` lists it, from each of the app's openings: its id, the path of slugs from its opening's, a Child's slot between; its name; its depth; its parent's id; and the Actor it is played on, depth first. `play` plays the path to one by its id: the app opened anew, as a page load would, on a world built again, its opening's controls run first, then each Story's steps run and its `expect` checked, and answers the Report, each Story on the path with each step and whether its `expect` held, and the first failure, or `StoryRefused` when the app runs no FakeWorld, has no Stories or no Story has the id. The app is then whoever's to drive. Stories exist only in fake mode.
_Avoid_: scenario, fixture, preset

**Shape**:
One plain description of a Schema's encoded side, which a card reads to show a value and a form reads to fill one: text, a number, a switch, a choice of literals, a struct of fields, each with its name, whether it is optional or nullable, and its description, an array, or else JSON, named in words. Every Message's payload, every State's data, a Model, Props, a Fake's state and each control's payload have one. Not an Actor's Shape, which is Kabuki's word for what `Actor.define` gives.
_Avoid_: schema (that is the Effect value), form, type

**Attachment**:
A function Kabuki calls with each app it starts, which returns how to stop it; given through the app's `attach` option. `connect` makes one.
_Avoid_: plugin, hook, extension

**Inspector**:
This package's panel, Kabuki's Inspector: a Kabuki app of its own that reads and moves one Kabuki Session only through the ten calls, so it reads the same in the page, beside the app, and in DevTools. One Board: the Instances at the Step shown, each a card showing what that Step changed, the Message as a chip above the card that took it, which opens how it got there, over the Timeline of every Step kept. Picking a Step reads it with `step` and leaves the app at its Head unless the preview setting is on; Fork carries the app on from the Step shown and drops every Step after it. Opening a card reads its Instance whole with `look`, with its Actions. Beside the Board, World, when the app has Fakes, and Stories as a second tab when it has Stories; on a screen too narrow for both, they slide over the Board. Presenting, only the Board, with nothing to press. It keeps no History of its own.
_Avoid_: devtools (that is the Dialog or the app), viewer, debugger

**World**:
The Inspector's view of the app's FakeWorld, read with `world` and driven with `control`: a card per Fake with its state now, and a button per control, which opens a dialog when the control takes a payload. A control runs without waiting: what it changes shows in the Fake's state, and only a refusal comes back, with its reason. It is always now: Time Travel never moves it.
_Avoid_: World tab, fake panel, bubble (the Fake World's own button)

**Stories panel**:
The Inspector's list of the app's Stories, read with `stories` and played with `play`, a tab beside World: a tree that starts with only the openings, each row a Story's name, the sentence from the root on hover. Clicking a row plays it, one at a time, marks it passed or failed, and opens what may follow it, every other branch closed; a chevron opens or closes a branch without playing it. Above the tree, the story so far: each Story on the path played, "then" before each, its steps on demand, and why it failed.
_Avoid_: scenarios, test runner, story list

**Actions**:
The part of an open card that Sends the app a Message: every Message its Instance's Actor takes now, its top level's and its State's, as its Look says, each a form built from its payload's Shape. A blank optional field is left out and a blank nullable one is `null`. What came of it shows beside it: handled, ignored, queued, refused with the reason, or why it was not sent. While the Inspector shows a past Step, Actions offer only to go back to now.
_Avoid_: commands, buttons, controls (a Fake's word)
