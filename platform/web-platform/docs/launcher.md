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

## Phone: the whole screen

- Below 48rem it covers the whole screen, in from the right in 250ms on
  the sheet curve, and leaves in 200ms. `onCovers` says when it starts to
  cover the screen and when it starts to leave, so whoever frames it can
  give it the screen at the same moment, as Connect's Hub hides its tab
  bar.
- A swipe right from anywhere on it closes it. It follows the finger 1:1,
  gives with capped tension, 24px at most, when pulled left, and dims the
  page under it less as it goes.
- Let go, it closes on a flick of 500px/s, or when its momentum would
  carry it past 35% of the screen; otherwise it springs back. A release
  that moved it swallows the click.
- The × closes it too, so the swipe is never the only way.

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
- On a touch screen, sending from a Composer lets go of the field, so the
  keyboard goes down and the reply can be read.
- On a phone it keeps to the visual viewport while the software keyboard
  is up, and the bottom safe area counts as nothing then. In a frame on
  iOS the page never sees the keyboard; whoever frames it must count the
  keyboard in `--safe-bottom`, as Connect's Hub does, and the dock keeps
  above that.
- Under reduced motion nothing travels: it crossfades in 200ms, and a
  release jumps to where it settles.
