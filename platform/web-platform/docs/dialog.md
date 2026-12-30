# Dialog

How a Dialog, a Drawer and a CommandDialog behave on a phone, and why. When
to use each is in [composition.md](../src/ui/composition.md#over-the-page).

## Its frame

Every Dialog and Drawer has the same one, drawn for it:

- **Its title at the top left, an × at the top right,** always in the same
  place, 44px under a thumb. It holds at the top as the rest scrolls, and is
  last in the order of keys, so the first field or button comes first.
- **The × is the Dialog's own.** An app draws no other, and no "Cancel" in a
  `DialogBar`. Only `dismissible={false}` takes it away.
- **With a `DialogBar`, the main button is between the two.**
- Content that starts with something other than the title, such as tabs, leaves
  it `mr-12`.

## Its shape on a phone

- **A phone is a touch screen no wider than 640px:**
  `(max-width: 640px) and (pointer: coarse)`, the same query UI SDK uses
  when a popup of its own picks a sheet.
- **The shape is picked as it opens and kept until it has closed,** so
  turning the phone never swaps an open dialog for another and loses what
  was typed in it. The Dialog follows `open` only for this; UI SDK keeps
  the state.
- **A server draws a dialog,** since it can't tell a phone. It is closed
  then anyway.
- **A Drawer is `<Dialog phone="drawer">` under its own name.** It has
  Dialog's parts and classes and keeps no styles of its own.
- **The parts inside are the same in every shape,** so a dialog is written
  once.

## What has focus as it opens

- **The Dialog picks it by the input, not the app.** On a touch screen a
  Drawer or a top Dialog opens with the content in focus, never a field,
  as [touch.md](touch.md#focus) says. Under keys and a mouse it takes UI
  SDK's `initialFocus` as given: `auto`, `content`, `none`, a selector, an
  element or a function that finds one.
- **So `initialFocus` takes no function of the interaction type,** as Base
  UI's did. "Focus the field for keys, nothing for a touch" is what every
  Dialog does already; an app names only what keys and a mouse focus.

## The sheet

The sheet is UI SDK's Dialog, which keeps focus, Esc, the dim and what a
screen reader hears, drawn at the bottom. A swipe moves it through
use-gesture, like every other swipe, so the sheet, the tabs inside it and
the stack under it share one Gesture and never fight
([touch.md](./touch.md)). UI SDK's own Drawer is not used: its drag code
listens apart from use-gesture, and a finger lift it misses leaves it
stuck mid-drag, ignoring every touch after.

- **It follows the finger down from the first pixel.** Let go past
  40% of its height, counting where its speed would carry it, or flicked
  down, it springs off and closes, felt as a light tap at that point. Brought back first, or let go short, it
  springs back. Both springs take 250ms with no bounce, and start at the
  finger's speed.
- **It is pinned to the bottom.** Pulled up, it gives with capped tension,
  `d / (1.5 + |d| / 24)`, and springs back. Its surface runs on below it,
  so no gap opens under it.
- **What scrolls inside it keeps the finger** until it is at its top; then
  a swipe down moves the sheet. use-gesture decides this.
- **It rises in 250ms and leaves in 200ms,** on the drawer curve. Under
  reduced motion it fades instead.
- **The dim fades as the sheet goes down,** with the finger, so a sheet
  half gone has half its dim.
- **A press on the dim is a press outside:** it closes the sheet, or is
  refused and reported, as for a box. A sheet that can't be dismissed says
  so for a swipe too, with reason `swipe`, and springs back.
- **The sheet is a trapped Gesture Zone,** so a swipe on it never also
  opens a sidebar or goes back. Its dim and the layer around it keep the
  `data-zone-gesture="disabled"` mark.
- **A sheet goes down with the keyboard, not after it.** UI SDK lowers a
  sheet only once the screen says the keyboard has gone, which a phone
  says when it has finished hiding, then slides for 250ms more: the sheet
  hangs where the keyboard was. So when a field in the sheet loses focus
  to anything but another field, the sheet drops its keyboard gap at once
  and slides down beside the keyboard. When UI SDK hears of it later,
  the sheet is already there, so nothing moves twice.

## Typed in at the top

`phone="top"` hangs the box from the top of a phone, as tall as what it
holds. It is for a dialog with a field in it.

- **It opens with no field in focus.** A field in focus as it opens would
  raise the keyboard over the rest, or on iOS, which allows no keyboard
  then, only make the box small. So the whole of it is seen first.
- **While a field has focus, it ends 56% of the way down.** An iPhone's
  keyboard, its bar and its suggestions leave at least that in an App in
  Connect, over Connect's tabs. The box scrolls there, with the field brought
  to its top, its label with it. `--safe-*` is what a frame's host says
  is covered of its edges.
- **Nothing is measured.** In a frame, iOS tells the page nothing of the
  keyboard. What matters is when: iOS notes where a field is as it takes
  focus, and moves the whole page if the keyboard would cover it there.
  So the box gets ready on the press, before the focus it leads to, and
  iOS finds the field clear and leaves the page alone.
- **It grows back 150ms after a field loses focus.** The press that took
  focus away is still on its way to what it was aimed at, which must not
  move from under the finger.
- **A `DialogBar` holds the title and the button that ends it,** at the
  top as the rest scrolls, where no keyboard covers it.

## The dim

- **Black at 50% as an image, never a background color:** iOS Safari
  paints its bars solid from a fixed element's background color.
- **A finger dragged on the dim moves nothing.** iOS can still scroll a
  page whose overflow is hidden, so the dim takes no pan of its own.
