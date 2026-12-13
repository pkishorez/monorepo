# How a touch is shared with the browser

The browser and the app both want every touch. This page says how the
provider and the touch input split them, and why each rule is there. The
code is in `src/gesture/provider/`.

## Who hears a touch

- The touch input listens on the window, in the capture phase, so nothing
  inside a zone can hide a finger from it.
- Only touch and pen pointers make a Gesture. A mouse drag selects text and
  never scrolls, so the browser keeps the mouse
  ([ADR 0013](./adr/0013-the-mouse-never-makes-a-gesture.md)).
- A finger where the zone is `disabled`, or in text being edited, is left
  alone. Text being edited keeps its own touch handling: selecting and
  dragging the caret. A field that is not focused is like any other
  element: a swipe over it is a Gesture, and a tap still focuses it.
- `data-zone-gesture` on any element in a zone decides the zone's hold on
  touch for that element and what it holds; the nearest one decides.
  `enabled`: the zone captures every touch there, even over something that
  scrolls. `disabled`: the zone never takes a touch there. Without one, the
  zone captures a touch only when a listener takes it.
- A Gesture starting in a zone is heard by that zone and each zone around
  it, up to and including the first trapped one. Sibling zones never hear
  each other. A finger that lands in another provider's zone stays with
  that provider.

## Who takes a touch

The browser decides what a touch may do as the finger lands. Each zone's
element has `touch-action: pan-x pan-y`, so the browser can still scroll
whatever the zone does not take. Nothing in a zone zooms the page.

At the first movement, one owner is chosen, and the first rule that matches
wins:

1. Two or more fingers are down: the zone.
2. The finger landed outside every zone: the zone.
3. The zone is `enabled` there, or a listener captures where the finger
   landed: the zone.
4. Something that can still scroll that way, between the finger and the
   zone that would take the touch, keeps it: the browser. It counts only
   where `touch-action`, from the finger up to it, lets the browser pan
   that way: panels that scroll sideways under `pan-y` are moved by the
   zone, not the browser. This passes over
   any zone inside that does not want the touch, such as a list's swiped
   rows under its pull to refresh. A finger moving up scrolls the content
   down.
5. A listener wants the Direction: the zone. Otherwise the browser.

The zone that takes it is the innermost whose listener captures where the
first finger landed, or else the innermost with a listener that wants its
Direction. Listeners that act in the other zones drop it, and they never
hear the Direction first, or they would start acting on a touch they are
about to lose. Listeners that only watch keep it.

When the browser owns a touch, it scrolls, the Gesture ends interrupted,
and nothing is tracked until every finger lifts. Only a touch the zone keeps
tells its listeners a Direction: one the browser scrolls must not start them
moving before it cancels them.

Holding the browser back has to happen on each zone's own element, not the
window. A blocking touch listener on the whole page would make every scroll
wait for it.

## Reading the Direction

The Direction is whichever of the four ways a touch moved most. The browser
sends a finger's `pointermove` before its `touchmove`, so until the
`touchmove` decides the owner, a move only moves. With no touch event to
read it first, such as for a pen, the Direction is read once the pointer has
moved 10px (`SLOP`).

## Browser quirks it works around

- **The release goes to where the finger landed.** iOS sends a finger's
  `pointerup` to the element it landed on, even after that element has left
  the page, and from there it never reaches the window. The touch input also
  listens on that element.
- **The edge swipe starts at `touchstart`.** iOS starts its back and forward
  swipe before any `touchmove` the zone could hold back. Only a `touchstart`
  kept from the browser stops it. A touch within 24px of a side edge
  (`EDGE_GUARD_PX`) is kept, when it lands in a zone on nothing turned off
  and on nothing that must still click, and a listener could take it there
  or guards that edge.
- **Taps must still click.** Links, buttons, fields, labels and anything
  focusable keep their touches at the edge, so a tap on them still works.
- **The click comes late.** A release that moved something must not also
  click what is under it. Mobile browsers send the click a moment after the
  finger lifts, sometimes after other tasks, so the touch input waits up to
  600ms for it, or until the next finger lands. It also cancels the
  `touchend`, which stops the browser's click and mouse events for that
  touch altogether. Only the browser's own click is swallowed: a click the
  page makes itself, such as a picker following a link as a finger lifts,
  goes through. A swallow meant for a touch whose end came first never
  reaches the next touch.
- **A release can go unheard.** When more fingers are tracked than are on
  the screen at a `touchstart`, the Gesture under way is stale. It ends,
  rather than the next touch joining it.
- **A long press opens the callout menu.** In a zone, the app owns touch, so
  the menu is stopped there, except in text being edited.
- **Safari pinch-zooms from its own events.** Its `gesturestart` is stopped
  on each zone's element.
- **A long press elsewhere owns the touch.** An element marked `data-held`
  has fired a long press and its finger is still down, as the UI SDK does.
  A Gesture that began under it ends.
- **Android reuses a lifted finger's id.** The new finger takes the old
  one's place in the Gesture, last in landing order.
- **The page goes away.** Losing focus, or the page going hidden mid-touch,
  cancels every finger. Pointer events stamp their time on the
  `performance.now()` clock, so that is the time the fingers lift.

## Testing without a browser

The provider never looks inside what a finger landed on; only the zone tree
it is made with does. The page's tree is read from the DOM, as `DOM_ZONES`.
A test may hand the provider a plain tree instead, as
`src/gesture/provider/tests/provider.test.ts` does.
