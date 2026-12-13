# Launcher

How the Launcher moves, and why. Every number it moves by is a named
constant in [`components/launcher/motion.ts`](../src/ui/components/launcher/motion.ts),
so tuning it is one file.

## One surface

- The round button and the panel are one element. It is laid out as the
  panel and drawn only inside a clip, an inset rectangle with round
  corners, which one value, from 0, the button, to 1, the panel, carries
  from the button's box to the panel's. Nothing is scaled to grow, so the
  text inside is never stretched, and a click outside the clip reaches the
  page under it.
- The button's color lies over the panel and is gone by a third of the
  way. The "+" rides the clip's top right corner, 28px in, which is the
  centre of the 56px button and of the header's close button alike, and
  turns 45° into the ×. The real close button is under it.
- Opening is a spring with no bounce, `visualDuration` 0.4. Closing from a
  tap is quicker and quieter, 200ms on the Out curve. A close from a swipe
  carries on from the finger's speed on `SPRING`, from where the finger
  left the panel into the button.
- The header, the body and the dock fade in, rising 6px, 40ms apart,
  starting once the clip is 70% of the way; on a close they go at once.
- Whatever moves, the origin of a press or a drag's shrink is the centre
  of what is shown, so a press sinks the button into itself and a pulled
  panel shrinks around its middle.
- Opened again while it closes, it turns back from where it is, at the
  speed it had.
- Under reduced motion the clip jumps and the whole surface crossfades in
  200ms; a finger still moves it.

## Phone and desktop

- From 48rem the panel stands on the right, 12px from the window's edges,
  resized by its left edge: a mouse drag, or the arrow keys on the handle,
  from 360px to 960px, leaving 120px of the page. The width is kept on the
  device. Its expand button grows it to the whole window, the clip carried
  between the two on the In-out curve in 250ms; from the keyboard it
  jumps.
- Below 48rem it fills the page it is on and nothing more: it never asks
  for the screen, so a tab bar around or over the page stays in sight.
  Its header and dock keep to the room the host gives (`--safe-top`,
  `--safe-bottom`), the device's safe areas when there is no host, so the
  dock sits just above a tab bar, or at the screen's foot without one.

## Closing by a swipe

- A swipe right from the left 20px of the body, or pulling the header
  down, moves the whole panel 1:1, shrinking it by up to 8% as it goes.
  Back past where it started it gives with capped tension, 24px at most.
- Let go, it closes past 35% of the screen with its momentum, or on a
  500px/s flick, unless it was moving back faster than 100px/s or the
  finger came back more than 10px from the furthest point it reached;
  otherwise it springs back. A release that moved it swallows the click.
- A mouse never swipes it; the ×, Escape and the expand button are the
  way there.

## Focus and the keyboard

- Open, Tab and Shift+Tab stay inside it, and it is a modal dialog to a
  screen reader. Closed, focus goes back to what had it before, or the
  button.
- `focusOnOpen` is focused at once with a mouse or keys. On a touch screen
  the dialog itself has focus, so the keyboard rises only when the field is
  tapped.
- Escape closes it, unless a menu or a list is open over it.
- On a phone the panel keeps to the visual viewport while the software
  keyboard is up, so the dock stays over the keyboard, and the bottom safe
  area counts as nothing then. In a frame on iOS the page never sees the
  keyboard; whoever frames it must count the keyboard in `--safe-bottom`,
  as Connect's Hub does, and the dock keeps above that.
- The × keeps by the header wherever the panel's top padding puts it.
