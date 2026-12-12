# Dialog

How a Dialog, a Drawer and a CommandDialog behave on a phone, and why. When
to use each is in [composition.md](../src/ui/composition.md#over-the-page).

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
  once. UI SDK names the sheet's description after its drawer, so both
  names are placed alike.

## The sheet

The sheet is UI SDK's Drawer, moved by its pointer driver rather than by
the browser's scrolling, for two things a sheet must do:

- **Letting go decides.** Once a swipe has dismissed it, it is leaving,
  and a finger can't catch it and pull it back.
- **It is pinned to the bottom.** It can be pulled down, never up off the
  edge. Pulled up, it gives with capped tension and springs back, never
  more than 20px: UI SDK's rubber band with a 20px reach and a 2/3 slope,
  `d / (1.5 + d / 20)`. Its surface runs on below it, so no gap opens
  under it.

More:

- **The space over the sheet is the sheet's too.** UI SDK moves a sheet
  only from a touch that lands in it, so an empty part of the sheet, a
  screen tall, sits above it. A swipe down there moves the sheet, and a
  tap there is a press outside: it closes the sheet, or is refused and
  reported as one outside the box is. So the sheet always has a
  controller, the app's or its own. A dialog with `modal` other than true
  leaves the page usable and keeps no such space.
- **The dialog and its dim are off limits to any Gesture Zone**
  (`data-zone-gesture="disabled"`), since UI SDK moves the sheet under the
  finger itself: a swipe on either never also opens a sidebar. The layer
  around them carries the mark too, and so do they, as UI SDK may put
  them elsewhere in the page.
- **The sheet's dim has no fade of its own.** UI SDK sets its opacity as
  the sheet moves, which fades its blur with it. The box's dim fades with
  the box instead.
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
  keyboard, its bar and its suggestions leave at least that in a Connect
  app, over the Hub's tabs. The box scrolls there, with the field brought
  to its top, its label with it. `--safe-*` is what the Hub says is left
  of the edges inside its frame.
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
