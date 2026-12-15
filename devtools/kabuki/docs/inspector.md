# The Inspector

The Inspector is the panel that shows it, a Kabuki app of its own that
reads and moves the app only through `KabukiSession`. It is one Board: the
app's Instances at the Step shown, each a card in a tree that runs left to
right, over the Timeline of every Step kept. A card shows
its Instance's name, Actor and key; then its State in a block of its own,
with what changed it and the fields only that State carries; then its Model,
Props, Workers by how they run and what it provides, one line per value. The
rows the Step changed are tinted amber, added ones green and removed ones
red. A changed row shows only its new value; clicking it shows what it was
beneath, and a setting shows that on every changed row. Any other row opens
its value as JSON, a changed one's braces open the diff, a section's title
the whole section, and the header the Instance. The Message sits as a chip just above the card
that took it, and a dashed curve labelled with what carried it, such as
`emits Toggled` or `load worker`, runs straight to the chip from the card or
Worker that sent it. The chip opens the Message: how it got there, Step by Step
back through Emits and Commands to the View, Worker or outside that started
it, its payload as JSON, what it changed and what it asked for. A card with
more than eight Children shows five: the ones the Message went to or came
from, the ones you picked, then the ones the Step changed and the first few;
the rest wait behind a card that finds and picks them, or shows them all. A
Worker that runs per key is one row whose count lists every key. Moving to
another Step animates only what changed. ⌘ or Ctrl and the wheel zooms at
the cursor, a drag pans and the wheel alone does nothing, two fingers pinch and pan on touch,
and buttons zoom in, out and to everything.
Picking a Step reads it without moving the app; a setting previews it in
the app, and another shows what the Step removed. Fork carries the app on
from the Step shown, dropping every Step after it. Opening a card shows the Instance whole and
its Actions: every Message it takes in the State it is in, each a form
built from the Message's Shape, Sent to the app with what came of it.
Beside the Board, World shows the app's Fakes; when the app has Stories, a
Stories tab beside it lists them as a tree, only its openings at first.
Clicking one plays it, marks it passed or failed, and opens what may
follow it, every other branch closed; a chevron opens or closes a branch
without playing it. Above the tree, the story so far reads the path
played, each Story marked, its steps one tap away. On a screen too
narrow for both, World and Stories slide over the Board from a button on
the Timeline. Why it is one Board is in
[ADR 0003](./adr/0003-the-inspector-is-one-board.md).
