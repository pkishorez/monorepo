# Thumb Picker

The Thumb Picker picks from a tree of choices with two fingers: the left
thumb rests still while another finger swipes. It reads the touches of the
Gesture Zone it is drawn in, so put it in one that covers the screen. A
mouse never opens it.

## The Thumb Lock

The thumb is the first finger down on the left half of the screen. It may
drift 14px and still count as still. While it is still, a second finger
landing starts the Lock, and the picker follows that finger from where it
landed. Lifting the finger ends the swipe and chooses; lifting the thumb
first calls it off and chooses nothing. The thumb may stay down for another
swipe.

Two fingers own the touch from its first movement. A swipe of one finger
is left to the Gesture Zones and the browser, so the page still scrolls.

## The walk

The walk is the Tree Walk in `tree-walk/`. It knows nothing of how the
finger is read or how the choices are drawn.

It starts on the place `start` names, with each list on the way there
open. Where the first id names nothing, it starts on the first top-level
choice. Nothing shows until the finger has gone `reveal` px (14 by
default). Then each `step` px (25 by default) makes one move, up or down
or sideways, whichever is more:

- Up and down Step through a list.
- Right opens the marked choice's own choices, on the one last marked
  there in this swipe, else the one on the way to where the swipe began,
  else the first.
- Left goes back.

Where a move leads nowhere, past an end or sideways with nothing to open or
go back to, the count starts again from the finger, so turning around
counts from where it turned. A sideways push there is a Wrong Way, once:
the card shakes. Moving one way restarts the count for the other.

Lifting the finger chooses the marked choice, unless it is where the swipe
began or on the way to it, or the picker never showed. A choice with
nothing to do is only a way in to its own choices.

## How it looks

It is one layer over the whole screen, in the browser's top layer so
nothing covers it. None of it takes a press: the fingers that drive it are
read by the Gesture Zone under it. It is drawn only in the browser, after
the page has hydrated. The page behind is dimmed and blurred as under any
popup.

The open list is a card that hangs 96px below the top of the screen and
its safe area, clear of the thumbs, which work the middle and the bottom.
The list it was opened from sits behind it to the left, smaller and
dimmed, with only the row that opened it bright: the way the walk came.
Any list before that is gone. Every card in sight stays solid, so the one
in front always covers the one behind; the one behind is dimmed by a veil,
not made see-through.

Rows are 32px, compact, because a row is moved to and never tapped. Every
row is one height, so a list's height follows from how many rows it shows,
and nothing is measured while a finger moves. A list shows from 5 to 11
rows, as many as fit in the top 62% of the screen. A longer list shows a
window of its rows that moves only as the marked row nears an end, keeping
one row in sight past it, as a native list scrolls. An end that hides more
rows fades out over 28px.

The marked row is under one wash that springs from row to row. A dot sits
beside where the swipe began, and a chevron on each choice with choices
inside it, nudged toward them while marked.

## Motion

The card fades in quickly, easing out, with a slight zoom from the top.
Opening a row moves the list you were in back and to the left as the row's
own list slides in from the right; going back sends the open list out to
the right as the one behind comes forward. The lists move on one spring
that never bounces, and the mark on a springy one. A card coming or going
fades fast, so it is never long see-through over another. A Wrong Way
shakes the cards side to side once. Under reduced motion nothing moves:
the lists only change.
