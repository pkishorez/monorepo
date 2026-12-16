# Launcher

How the Launcher moves, and why. Every number it moves by is a named
constant in [`components/launcher/motion.ts`](../src/ui/components/launcher/motion.ts),
so tuning it is one file.

## Opened by the page

- It draws no button of its own. The page opens it from a button in its
  header, so nothing floats over the page's own controls, such as a
  minimized video or a Dock. The caller keeps `open`, or leaves it to the
  Launcher with `defaultOpen`.
- It keeps whether it fills the page in `full`, which the caller may keep
  too, so a saved screen comes back at the size it had.

## Phone: a sheet

- Below 48rem it is a sheet from the bottom, half the page high, under
  the page's top safe area, over a dimmed page. It rises in 250ms on the
  sheet curve, and leaves in 200ms.
- Pulled up by its header it fills the page. Pulled down it goes back to
  half, and from half it goes away. Down works from the header and from
  the body, once what scrolls there is at its top; up only from the
  header, so the body still scrolls.
- Between half and the whole page only the top edge moves, with the
  header on it: the body and the dock stay where they are, and take the
  new room once it settles, so nothing jumps. Below half the whole sheet
  moves.
- Let go, it settles where its momentum would carry it: a flick of
  500px/s goes on to the next size, or away; otherwise it goes away past
  35% of the room below half, and fills the page above a quarter.
  Pulled above the page's top it gives with capped tension, 24px at most.
  A release that moved it swallows the click.
- A press on the dock fills the page at once, before the field takes
  focus, so the keyboard never squeezes a half sheet: the field sits at
  the page's foot over `--safe-bottom`, as on a whole page. The software
  keyboard coming up fills it too.
- A tap on the dimmed page closes it.

## Desktop: a panel

- From 48rem it is a panel on the right, 12px from the window's edges,
  sliding in from past the right edge on the same curve. It is resized by
  its left edge: a mouse drag, or the arrow keys on the handle, from 360px
  to 960px, leaving 120px of the page. The width is kept on the device.
- Its expand button grows it to the whole window, its clip carried
  between the two on the In-out curve in 250ms; from the keyboard it
  jumps. A mouse never swipes it; the ×, Escape and the expand button are
  the way there.

## Focus and the keyboard

- Open, Tab and Shift+Tab stay inside it, and it is a modal dialog to a
  screen reader. Closed, focus goes back to what had it before, such as
  the button that opened it.
- `focusOnOpen` is focused at once with a mouse or keys. On a touch screen
  the dialog itself has focus, so the keyboard rises only when the field is
  tapped.
- Escape closes it, unless a menu or a list is open over it.
- On a phone it keeps to the visual viewport while the software keyboard
  is up, and the bottom safe area counts as nothing then. In a frame on
  iOS the page never sees the keyboard; whoever frames it must count the
  keyboard in `--safe-bottom`, as Connect's Hub does, and the dock keeps
  above that.
- Under reduced motion nothing travels: it crossfades in 200ms, and a
  release jumps to where it settles.
