# Tray

How the Tray behaves, and why. Its numbers are in
[`components/tray/stops.ts`](../src/ui/components/tray/stops.ts).

A Tray holds tools for the page it is on, such as DevTools, and the page stays
in use while it is open. It asks nothing, so nothing is dimmed and focus is not
held in it. A question is a Drawer; a companion to talk to is a Launcher.

## Phone: a sheet with three sizes

- **Minimized**, it is gone, and what `rest` gives stands in its corner.
  **Half** is 55% of the screen: a list and a few buttons, with enough of the
  page above them to see what they do. **Full** leaves a strip of the page.
- The finger moves it from anywhere on it, 1:1, and what scrolls inside scrolls
  first. A flick goes one size on, however short; let go slowly, it goes to
  the nearest. Pulled past full it gives with tension.
- Two buttons do the same as the swipes: full or half, and minimize.
- Its sheet is always full height and only moves, so dragging lays nothing
  out again. `TrayScroll` ends at the bottom of the screen at every
  size.

## Desktop: a column

- From 48rem it is a column on the right, 25rem wide, and the body gives it
  that much room once it has come in. `half` and `full` are the same.

## A drawer over it

- `TrayDrawer` opens one thing in the Tray, such as an Actor's actions. It
  covers the Tray and nothing else, and leaves its edge showing, so the page
  stays in sight and in use. A Drawer would dim it.
- It has a title at the left and an × at the right, as every Dialog has. The ×,
  a swipe down, Escape and a press on the edge above it close it, and the Tray
  is where it was. A flick up makes the Tray full.
- It never holds another one.

## Over everything

- It is in the browser's top layer, so it stays above a Dialog the page opens,
  and what opens inside it, such as a Dialog with its `container` in the Tray,
  is above it.
- Escape inside it minimizes it, or calls `onEscape`. An Escape pressed in the
  page is the page's.
- Opened from its corner with the keyboard, focus goes into it, and back to the
  corner once it is minimized.
- Nothing to type in goes in it: a field opens in a Dialog with `phone="top"`.
