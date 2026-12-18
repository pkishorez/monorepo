# Components

How the smaller components behave, and why. When to use each is in
[composition.md](../src/ui/composition.md). Dialog, Drawer, Tabs, the
Launcher and the Tray have pages of their own: [dialog.md](./dialog.md),
[tabs.md](./tabs.md), [launcher.md](./launcher.md) and [tray.md](./tray.md).

## Button

- **Pending is drawn from the button's own state** (`group/button`), never
  from a pending element around it. The label fades rather than hides, so
  the button keeps its width and its name for screen readers.

## Command

- **Nothing in a command menu animates.** It is opened many times a day,
  and a list that moves as it narrows makes each search slower to read.
- **A palette is a dialog on a phone too,** held near the top, because the
  keyboard needs the room a drawer would take.
- **On touch, a palette opens with focus on the dialog, not its field,** so
  the keyboard doesn't rise over half the list before it is read; a tap on
  the field brings it. Under a mouse, focus goes into the field. The
  pointer decides as the palette opens, because whatever opened it may not
  be UI SDK's trigger, and so can't tell UI SDK a finger did.
- **The empty message stays in the page, empty, while something matches.**
  UI SDK keeps it there, so it is hidden then rather than leaving a gap
  over the list.

## Collapsible

- **Its panel only shows or hides.** Its height never animates, so it
  opens at once.

## CopyButton

- **Its press is never pending.** Its `onClick` returns nothing: a copy is
  instant, and a pending Button would flash.

## Field

- **A field set has `min-w-0`,** which undoes a fieldset's habit of
  growing to fit its widest child.
- **A legend keeps its own gap below it.** A browser draws a fieldset's
  legend outside its flex layout, so the set's gap never reaches it.
- **A label around a disabled control dims by color, not opacity,** so the
  control inside it is not faded twice.

## IFrame

- **Its box is the page's own background until its page is ready,** never
  the white a browser, iOS included, paints into a frame whose page has not
  drawn yet.
- **The frame is made only in the browser, after the first render,** so its
  one `load` is its page's. A frame drawn by the server could load before
  React listens, and would stay hidden.
- **A page ready within 100ms just fades in.** Past that the fallback
  shows, for 300ms at least so it never blinks, then gives way to the
  page. A page that is no longer ready, as one that reloads, starts again.

## Input

- **An input in a group goes bare.** The group draws the box, its ring
  while the input has focus, and its red while the input is invalid, so
  each is drawn once. A press on the group's text or icons focuses the
  input.

## Kbd

- **`keys` are drawn from the server's guess first,** then corrected by
  UI SDK once the page runs, so server and browser never disagree.

## ScrollArea

- **Its viewport keeps its scroll inside it** (`overscroll-contain`), so
  reaching either end never moves the page.

## Select, Menu and Popover

- **They open beside their trigger, on a phone too.** UI SDK's sheet is
  slow to open, lifts off the bottom edge when dragged, and blocks the page
  while it leaves, so it stays off for them until that is fixed.
- **While one is open, the page holds still and dims,** all but its trigger,
  which lifts above the dim, filled so the dimmed page doesn't show through
  it. It is modal: UI SDK stops the page scrolling, keeps room for the
  scrollbar so nothing shifts, and makes the rest inert, as a native
  select's picker does. The list opens above or below, wherever it fits,
  so the page never needs to move.
- **Only `modal={true}` dims.** `"trap-focus"` leaves the page usable. A
  change an app cancels leaves the dim as it was.

## Toast

- **Toasts sit within thumb reach on a phone:** the region spans the
  screen at the bottom, 16px from its edges, above the home bar and the
  keyboard. Where there is room it is a 384px column at the bottom right.
  The width decides, like any layout.
- **Collapsed, the toasts behind the front one peek out 8px each and
  shrink 5% each;** expanded, each stands 8px above the one in front.
