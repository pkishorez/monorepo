# DevTools Kabuki — Context

How a running Kabuki app shows up in DevTools: it connects as a Kabuki
Session and answers its calls, and DevTools, its CLI and the Inspector in
the page ask it only through them. Kabuki's own words (Snapshot,
History entry, Step, Head, Instance, Path, Runtime, Seek, Fork,
Time Travel, Timeline, Source, Change, Chain, Work report,
Settled, Fake, FakeWorld, Flow, Path, Place, Act, Scene, Move) are defined in the
[Kabuki context](../../foundation/kabuki/CONTEXT.md); DevTools' in the
[DevTools context](../devtools/CONTEXT.md).

## Language

**Kabuki Session**:
One running Kabuki app connected to DevTools, under a name: one name is one live Kabuki Session. It is a **Page** or a **Program**, as it says when it dials. Two Apps in one tab are two Kabuki Sessions. It asks for a name, the page's `?kabuki-session`, else the one it is given, else the one this tab used before, else a readable one made up; DevTools never renames it, and a page whose name another live page holds is Taken. The app dials DevTools, then answers over that socket; DevTools keeps a Kabuki Session in memory, Connected or Reconnecting, until it is Gone. Always "Kabuki Session", never bare "session": Session already means an Account's Session.
_Avoid_: tab, connection, client, session (on its own)

**Program**:
A Kabuki Session with no page: a server or a CLI whose Runtime runs in Node, connected with `connectRuntime` when its env names a DevTools. Shown as "program", beside "web page".
_Avoid_: CLI, process, node session

**Place**:
What a Kabuki Session's name ends with when the Workbench started it: its Instance, `launcher-1.connect.main.shop`, and every shorter ending, such as `connect.main.shop`. A Kabuki Session is within each of them.
_Avoid_: prefix, namespace, scope

**Connected**, **Reconnecting**, **Gone**:
What DevTools knows of a Kabuki Session. Connected while its page answers; Reconnecting once the socket closes or the page misses two pings 5 seconds apart, and a call to it waits; Gone 30 seconds later, when it leaves the list and a call to it is `KabukiSessionNotFound`. A page that dials back under the name while Reconnecting is the same Kabuki Session again.
_Avoid_: left, offline, dead, disconnected

**Taken**, **Take over**, **Taken over**:
A page that asks for a name another live page holds is told it is Taken, and waits; it can Take over, which gives it the name and tells the other page it is Taken over, so that one stops dialing until asked to take the name back. A page that no longer answers within a second loses its name to the next page that asks, with nothing said. A Program always takes over, since a newer run replaces the older one.
_Avoid_: steal, kick, duplicate, conflict

**Environment**:
Where a Kabuki Session runs, as DevTools lists it: the one `connect` is given, else the page's host (`localhost:5173`, a tunnel's host), else `default`, as on a server. Names stay unique across Environments.
_Avoid_: host, origin, stage

**The calls**:
Everything DevTools asks of one Kabuki Session, behind the `KabukiSession` Service: `outline`, `actions`, `mark`, `pick` and `send`; `world`, `control`, `flows`, `playFlow`, `setFlowSpeed`, `moves`, `move`, `startOver`, `scenes` and `play`; `link`, `takeOver`, `rename`, `retry` and `dialAt`; and, for an agent, `history`, `step`, `look` and `evaluate`, which runs code in the page and answers its value made JSON-safe, or what it threw. Answered in the page straight against the app and its FakeWorld, with nothing serialized, or through the DevTools Server, which passes each call to the tab over one RPC group; the two answer alike. The tab computes every answer, since only it has the Actors' code. An Instance is named by its Path, sent as `address`; every value of the app's own is sent as its Actor's Schemas encode it, trimmed where it is long, and taken back the same way: a Message or a control's payload arrives as plain JSON and the tab decodes it. A value is shown, in the Inspector and to an agent alike, by one printer, as indented `key: value` lines.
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

**Story** (in the card):
The Path a person tells by picking: how the app opens, then what happens next, each time only from what may. Shown as a column, with how each Step went and what goes on behind it; **Play** opens the app anew and plays it. A ready Flow opened is a Story too, to cut back and go on from. Not Kabuki's Story, a test of one Actor's logic.
_Avoid_: timeline, recording, queue

**Check**:
Playing one Flow, a group or all of them at Instant, each then marked passed or failed, with why.
_Avoid_: run, test (that is Vitest's)

**Scene**:
Kabuki's Scene, as `scenes` lists it, from each of the app's openings: its id, the path of slugs from its opening's, a Child's slot between; its name; its depth; its parent's id; and the Actor it is played on, depth first. `play` plays the path to one by its id: the app opened anew, as a page load would, on a world built again, its opening's controls run first, then each Scene's steps run and its `expect` checked, and answers the Report, each Scene on the path with each step and whether its `expect` held, and the first failure, or `SceneRefused` when the app runs no FakeWorld, has no Scenes or no Scene has the id. The app is then whoever's to drive. Scenes exist only in fake mode.
_Avoid_: scenario, fixture, preset

**Move**:
Kabuki's Move, as `moves` lists it: something that can happen from where the app is now, with its id, its Actor's name and its own, then `/2`, `/3` for later Instances of the Actor; its name; what it is about; its Actor and the Path it is played on; and its steps in words, each a gap, with its seconds, or not, and whether it is taken on the screen. The list is worked out again as the app or a Fake changes. `move` plays one by its id at a Speed, telling each step as it comes to it, and ends when the last is done; it fails with `MoveRefused`, with the step it was at and why. No longer listened to, it stops. Moves exist only in fake mode. DevTools lists one with a gap under **Flows**, and one without under **Events**.
_Avoid_: wait, answer, scenario, action (that is a Message)

**Speed**:
How fast a Flow plays: Instant, as a test, or 0.5 to 3, where 1 is as it would really be. It is the speed of the app's whole clock. For a Move it is less: what its gaps are multiplied by: 0 for none, 0.5, 1 as written, or 3 for slow, shown as Instant, Fast, Normal and Slow. It changes the gaps alone, never the steps or the app's own animations.
_Avoid_: delay, playback rate

**Shape**:
One plain description of a Schema's encoded side, which a form reads to fill one: text, a number, a switch, a choice of literals, a struct of fields, each with its name, whether it is optional or nullable, and its description, an array, or else JSON, named in words. Every Message's payload, every State's data, a Model, Props, a Fake's state and each control's payload have one. Not an Actor's Shape, which is Kabuki's word for what `Actor.define` gives.
_Avoid_: schema (that is the Effect value), form, type

**Attachment**:
A function Kabuki calls with each app it starts, which returns how to stop it; given through the app's `attach` option. `connect` makes one.
_Avoid_: plugin, hook, extension

**Overlay**:
DevTools over the app in its own page, drawn by `KabukiDevtools`, shown and hidden by its Button or its shortcut, `Ctrl /` unless the app gives another. Over an app on fakes it is a Card; whole, it is the full screen on a phone and a column on the right of a desktop that the page makes room for, with the Link as its header. It holds the Inspector whether shown or not, so it comes back as it was left. It steps aside on a phone while the page must be seen: for a Box, a Pick, a Move or a Scene gone to, and comes back when that fails.
_Avoid_: panel, drawer, tray, sheet, popup

**Button**:
The round floating button that shows and hides the Overlay, dragged anywhere on the screen. While a Move plays, a ring around it fills step by step.
_Avoid_: launcher (the Web Platform's, a companion to a page), bubble, handle

**Card**:
The Overlay small, beside its Button: the Story and the ready Flows, or for an app without Flows the Moves, the Speed and **Go to**, a menu of the Scenes. **All of DevTools** makes it whole, and **Make it small** brings it back.
_Avoid_: popup, mini mode, widget

**Link**:
Whether DevTools sees the app, in the Overlay's header, as the Tab says: Connected, with its name and URL there, Looking, Unreachable (DevTools isn’t running), Refused (DevTools speaks another Protocol), Taken, Taken over, Off, or Switched off in a production build without the Switch, with Retry, Change URL, Take over, Use a new name and Take back.
_Avoid_: remote, connection, sync

**Tab**:
The page's line to DevTools, an Actor in a Runtime of its own that `makeLink()` makes and `connect` attaches the app to: where it dials, under which name, and what came of it.
_Avoid_: dialer, connection, client

**Protocol**:
The number a page dials with, `PROTOCOL`, raised when a page and DevTools no longer understand each other. DevTools refuses a page with another one, older or newer.
_Avoid_: version, API version

**Page origin**:
An origin whose pages may dial DevTools with no Token: a page on this computer always may, others only when DevTools is started with `--origin`.
_Avoid_: allowed host, CORS

**Switch**:
`?devtools=<token>` in a production page's address, the only way a production build dials DevTools. `connect` keeps it for the tab and takes it out of the address.
_Avoid_: debug mode, flag

**Token**:
The secret a DevTools Server started with `--token` asks of every dial. Whoever has it drives the page.
_Avoid_: password, key

**Inspector**:
What DevTools shows of one Kabuki Session, a Kabuki app of its own named `Inspector` that reads and moves the app only through the calls, so it is the same in the Overlay, placed in a page with `KabukiPanel`, and in DevTools. Its tabs: Play, Fakes, Actors and Console, Play and Fakes only on fakes.
_Avoid_: panel, debugger, viewer, board

**Actors**:
The tab with the app's live Instances as a tree, each with its State. A row opens its Actor in full: its State, Model, Props, Workers and Actions, as a page over the tree, or in DevTools as the next screen beside it.
_Avoid_: inside, outline (that is the call), map, graph

**Pick**:
Finding an Instance by tapping it: the next tap or click on the page does nothing to the app, and opens in Actors the innermost Instance drawn under it. Escape or Cancel stops it.
_Avoid_: select, inspect element, choose

**Play**:
The tab with what the app can play: the Story and the ready Flows. For an app without Flows, its Moves and Scenes: under Flows, the Moves with gaps between their steps, and the Speed, each opened to see its steps and where it is as it plays; under Events, the Moves that happen at once; under Scenes, its Scenes as a tree, to go to one at once or **Play all**, each then marked passed or failed, with why. It is what the Card shows a small part of.
_Avoid_: live, scenes panel, scenarios

**Fakes**:
The tab with every Fake in the app's FakeWorld, in a group for each machine it runs on, each opened for its controls, which change the world under the app as it is, and its state now.
_Avoid_: world (that is the FakeWorld), fake panel

**Console**:
The tab that runs JavaScript in the app's page with `evaluate`, and lists what each run returned or threw, the last hundred.
_Avoid_: REPL, terminal, eval box

**Action**:
A Message a person may Send to an Instance from Actors: one its Actor describes, under its `title`, or its tag in words. One its State does not take is under Not now, faded, saying which State takes it; one that takes values it cannot offer as buttons asks for them in a Dialog.
_Avoid_: command, button, control (a Fake's word)

**Box**:
The outline drawn on the page around one Instance, with its name, where its View put its `root`. It goes when its target is tapped again.
_Avoid_: highlight, marker
