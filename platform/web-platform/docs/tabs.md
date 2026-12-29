# Tabs

How Tabs (`src/ui/components/tabs`) looks and moves, and why. When to use
them is in [composition.md](../src/ui/composition.md#tabs).

## What is ours and what is UI SDK's

- UI SDK's Tabs does everything tabs do: the selection, arrow keys, Home and
  End, one tab stop, and pairing each tab with its panel for screen readers.
  Ours adds the look and the motion.
- UI SDK hides a panel that isn't selected. In `TabsPanels` every panel stays
  drawn beside the others, so the next one is there as the finger pulls it in.
  It drops `hidden` and is made `inert` instead, so neither a screen reader
  nor Tab reaches a panel out of view.
- As UI SDK shows a panel again, it undoes what it did as it last hid it and
  leaves it inert. Whatever writes `inert`, where the panels are has the last
  word: a panel on screen, even one sliding in, takes a touch, and only one
  wholly out of view is inert.
- The motion writes styles straight onto the elements, so following a finger
  never renders React.

## The looks

- `pill`, the default, sits the tabs in a round muted track and marks the
  selected one with a round pill of the page's color. A tab is 40px tall under
  a thumb, with an invisible band that makes the target 44px, and 32px under
  a mouse, where the band goes. The row holds 2px of room above and below
  for the band, or it would clip it and scroll up and down.
- `highlight` has no track: the selected tab is lit by a pill of the primary
  color, its label in the primary's own text color. It is sized as `pill`.

## The mark and the labels

- The mark is drawn once, under every tab, and moved by the motion: it never
  jumps from one tab to the next, it travels.
- Each tab's label is drawn twice: muted, and over it a copy in the selected
  color, clipped to the mark with `clip-path: inset()`. A label the mark is
  crossing is split cleanly at the mark's edge, never a blend of the two.
  The clip insets run past the tab rather than stop at its edges, so they
  change in step with the mark as CSS moves both. Screen readers hear the
  label once.
- When the panels swipe, the mark and the clips move frame by frame, so
  nothing transitions: the row is marked `data-tracking`. So is a finger
  scrubbing a row, once it moves. With no panels, the mark and the clips
  change together on the in-out curve in 200ms.
- When the tabs don't fit, the row scrolls and fades out at an end with more
  tabs past it, by as much as is left to scroll there, up to 24px.
- Whether the row fits is measured from the tabs, not the row's own scroll,
  which the mark under the last tab can reach a fraction past. A pixel over
  is rounding.

## Swiping the panels

- The panels' scroll is the one source. Wherever they are, even halfway
  between two, the mark is there too, and each tab's label is lit by how
  much of its panel is in view. When they come to rest on a panel, its tab is
  selected.
- A finger's swipe is use-gesture's, not the browser's, as every swipe is
  ([touch.md](./touch.md)). The browser's snap is slow to land and holds on
  to the next touch. So the panels follow the finger from where it landed,
  and when it lets go they slide to the nearest panel, or the next one on a
  flick, in 200ms, easing out, with no bounce. Snap is off while they slide,
  or it would pull each frame back to a panel.
- Under a mouse (`pointer: fine`), a click or a key goes straight to its
  panel, with no slide, as under reduced motion: a desktop switches views,
  and a slide there only delays what was asked for. The slide is a phone's,
  where it follows on from the finger.
- A trackpad or a wheel scrolls them as the browser does, and `snap-always`
  on each panel stops a hard flick from skipping a tab.
- Up and down stays the browser's: only a finger moving sideways first takes
  the panels. `touch-action: pan-y pinch-zoom` keeps the browser off
  sideways, and use-gesture reads it, so it knows the panels can't scroll
  that way under a finger. Something inside that scrolls sideways of its own
  keeps its touches. Two fingers are a pinch, not a swipe.
- A swipe toward no panel, past the first or the last, is not the panels':
  the zones around them get it, such as a back swipe or a sidebar.
  `overscroll-x-none` stops the panels at the ends with no rubber band.
- With `anywhere`, the panels listen in the zone of the Stack or Trail screen
  they are in, instead of one of their own, so a swipe works from its header
  and its dock. The forward swipe listens there too. Two that want the same way
  in one zone would both move, so the tabs leave a swipe left alone while the
  screen keeps a closed one.
- No tab is selected while a finger rests on the panels.
- Some browsers miss `scrollend` after a swipe, so a 150ms rest in the scroll
  events counts as the end too. A finger lifting may leave the panels still
  with no scroll after it, so they are looked at again once they have had
  time to rest.
- A right-to-left page scrolls to negative lefts.
- `contain: inline-size` takes the window's width from where it sits, never
  from the panels side by side, which would stretch a grid or a row around
  it.
- A panel's focus outline is drawn inside it, as the window would cut off one
  drawn outside.
- Pressing the tab already selected, while the panels are away from its panel,
  takes them back to it. Its value doesn't change, so nothing else would hear
  of it, and the swipe would carry on to the next tab.

## The row follows the panels

- When the tabs don't fit their row, the row moves with the panels, so the tab
  coming in is always in view. It goes in a straight line from wherever it is,
  even scrolled by hand, to the new tab in its middle, arriving as the panels
  do. It never slides back to the tab it is leaving first. A swipe that
  springs back takes the row back.

## Scrubbing a row that fits

- A row that fits is scrubbed by a finger or a pen: pressed anywhere, the
  mark comes to it and follows it sideways, between two tabs as much as on one.
  The panels show the tab the mark is nearest, never in between. Let go, the
  mark settles on the nearest tab, or the next on a flick, and it is
  selected. A row too long to fit scrolls under the finger instead.
- A mouse never scrubs: a press leaves the mark where it is, and a click
  selects the tab, the mark sliding to it once in 150ms. A drag that follows
  a mouse reads as the tab moving under the hand, and a mouse has the click.
- A press becomes a drag after 8px sideways; less is a tap. A flick is judged
  by the speed of the last move, carried 120ms ahead. A pointer held still for
  60ms before it lifts has stopped, so it is no flick.
- A row that can be scrubbed is the tabs' alone: it sets
  `data-zone-gesture="disabled"` so a Gesture Zone around it keeps off, and
  `touch-action: none` so the page never scrolls under it. It also cancels
  `touchmove`, for a browser that decides before it reads `touch-action`.
- The pointer is captured from the press, so a finger that wanders off the row
  is still the scrub's until it lifts. A press the browser cancels is
  nothing: the mark goes back to the selected tab.

## The row stays at the top

- A `TabsList` right inside its `Tabs` is sticky. It stands on the color of the
  surface it is on, as wide as that surface and a little past its foot, where
  the content fades out, so at rest it can't be told from the surface. One the
  app placed in a row of its own is the app's to hold: the sticky box becomes
  `contents`.
- Panels that scroll with what is around them share one scroll, so a tab
  changed from far down a long panel would open the next one at that depth,
  past its own end. As the panels start to move, the scroller goes back until
  the row is where it was first held, a pixel short so it stays held, and the
  panel being left is drawn higher by as much, through its `translate`, so
  nothing is seen to move. Once they land, the panel in view gives its place
  back to the scroll. Each panel opens at its own place.
- With `fill`, each panel scrolls on its own and never hands a scroll on.
  Once the panel in view has scrolled under the row, a hairline parts them.
