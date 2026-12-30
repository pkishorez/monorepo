# A Back Swipe owns its screen's left edge

Status: accepted. Extends ADR-0015.

A row that a finger swipes right, such as to mark it done, took that swipe
from the screen around it, so on a list full of such rows there was nowhere to
swipe back from. Now a one-finger touch that lands within 24px of the left
edge is captured by the enabled Back Swipe's zone, which beats every Direction
inside it. Past the strip a row still takes its own swipes, and the Back Swipe
takes the rest.

## Considered options

- **Let the Back Swipe win everywhere.** Rejected: a row could never be swiped
  right on a screen that goes back.
- **Let the row win everywhere on itself,** as before. Rejected: on both
  platforms the left edge is where people learnt to go back from.

## Consequences

- With a Sidebar that opens from the left and a stacked screen over it, the
  edge belongs to the zone nearest the finger that captures it: the screen goes
  back, and the Sidebar opens only from the first screen.
- A one-finger touch in the strip never scrolls, as ADR-0015 says of the
  Sidebar's.
