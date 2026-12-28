# Gallery

Gallery shows things on the page over the page, one at a time, to look at
closely. Each `GalleryItem` is drawn on the page however the app likes: a
thumbnail, a card, a chart. Pressed, the gallery opens and the item flies
out of its place into the middle of the screen. Closed, it flies back into
its place, or into the place of whichever item it was moved to.

## Two copies of an item

An item draws itself twice: on the page, and in the gallery as its `view`
or, without one, its children again. The copy in the gallery is a picture
to look at, never to use, so what it holds takes no presses and no focus.
While the gallery shows an item, the item hides on the page but keeps its
place, so what flies out and back reads as the item itself.

## A dialog with its own looks

The gallery is UI SDK's Dialog. It keeps the page inert and unscrolled,
keeps focus inside and gives it back to the item, and hears Escape and
Back. Each of those only asks to close: the gallery always closes the same
way, by flying the item home. None of the dialog's own looks fit, so it is
the whole screen with no box. The page shows through, softly blurred
under the background colour. A picture has a hairline edge and an 8px
corner, so one as dark or as light as the page still ends somewhere.

## Flying out and back

An item is laid out once, at its base size: a picture fitted to the area
at its own shape, anything else at the size it has on the page, so it
wraps and reads exactly as it does there. From then on only a transform
moves it: a scale, a turn and an offset from the area's centre. Every
gesture, button and flight changes those four numbers.

What an item is may be known only after it opened: its `view` is drawn a
moment later, and a picture says its size once it loads. Its base size then
changes under it, so it keeps the size it is seen at and goes on to fitted.

- A picture cropped on the page flies as itself: its crop opens out as it
  grows and closes again as it returns.
- What flies is the item's one child when it has exactly one, so the
  item's own padding never counts.
- Before it flies back, the page is scrolled, unseen behind the gallery,
  until the item's place is in view. It flies back turned upright.
- An item with no place in view, and every item under reduced motion,
  fades instead, in 200ms easing out.
- The flight home ends once the item is over its place to the half pixel,
  not when the spring has crept the last of the way.
- Moving to another item, the item left keeps its zoom and turn as it
  slides off, and is fitted again once it is off the screen. The row
  slides at the speed it was going, so a swipe carries on and quick
  presses chain.

## Fingers

What the fingers down mean is read again whenever one lands or lifts,
from where the item is then, so a pinch that loses a finger carries on as
a pan.

- Two fingers pinch about the spot between them and move it as that spot
  moves. They never turn it: that is the Rotate button's. Pinched past
  fitted or the furthest zoom (eight times fitted), it gives, and settles
  back once let go.
- One finger, zoomed in, pans it, and only that: past its edge it gives,
  moving a third as far as the finger, and never brings the next item in.
  Items change by a swipe only once zoomed all the way out.
- One finger, fitted, decides by the way it first goes. Sideways, the row
  of items follows it. Up or down, the item is lifted: it follows the
  finger, shrinking to half its size over the area's height while the
  backdrop is gone by two fifths of it. The spot taken stays under the
  finger as it shrinks.
- A tap, under 8px of movement, shows or hides the controls; beside the
  item, it closes the gallery at once. Two taps
  within 250ms and 32px zoom in on that spot, 2.5 times fitted, or back
  out, so the first tap waits 250ms to see if a second follows.

A swipe moves on to the next item when flicked toward it at 200px/s or
more, however short. Otherwise it counts where the swipe was headed: how
far it went plus as far again as its speed carries it in 0.2s. Headed past
a quarter of the width, it moves on; pulled back short of that, it stays.

A lifted item closes when let go 60px or more below where it was taken,
unless it is moving back up, or when flicked down at 300px/s from
anywhere.

A finger's speed as it lifts is read from where it was over its last
100ms. Its Motion values already read 0 by then, since it lifts where it
last moved. A flick over before a frame could see it has no trail, so its
speed is how far it went over the whole touch, and its way is told by
where it ended.

## Mouse and keys

The wheel zooms about the pointer; a trackpad's pinch arrives as a wheel
event with Ctrl held, and zooms faster. A drag pans while zoomed in, a
press that moves under 4px is a click, and a click shows or hides the
controls, or closes the gallery when it is beside the item. The arrow keys and the side arrows move between items; the side
arrows show only under a mouse, where there is no swipe.

## Controls

Reset, Rotate and Close sit at the top right, the caption and the count at
the bottom, on pills of the background so they read over any picture. They
show as the gallery opens and whenever the mouse moves, and fade after 3s
alone unless the pointer or focus is on them. A mouse that hid them with a
click shows them again only once it moves 24px from there. They fade
together in 200ms, easing out, and take no presses while hidden.

Each press of Rotate turns the item a quarter clockwise and fits it again.
Quick presses add up, and a finger that lands midway lets the turn finish.
Reset turns it upright and zooms it out.

The item sits 16px from the sides under a thumb and 64px under a mouse,
and leaves room above it for the buttons and below it for the caption, so
neither covers it until it is zoomed. A caption longer than two lines is
cut. Resized, the screen fits the item
again, or keeps it where it may rest if it was moved.
