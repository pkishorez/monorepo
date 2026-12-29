# Swipe Row

How a Swipe Row moves, and why. The gestures themselves are in
[touch.md](./touch.md).

- The row is a Gesture Zone of its own, so its swipe hears only it, inside
  the page's zone.
- It follows the finger and, behind it, shows what letting go does. The
  distance to commit, 40% of the row's width, follows the width as it
  changes. A flick of 650px/s commits however short.
- **The fill says how far is left.** Solid color comes in from the edge behind
  the row and gains on it, a little at first, so the tinted gap between them is
  what is still to go. It meets the row exactly where letting go acts. There
  what it says pops, and the row says `pass`, which an app plays as a haptic.
  Pulled back short of that point, it says `change`, so both ways are felt.
- The words are drawn twice, tinted and on the fill, and the fill is a clip:
  they turn as it crosses them, and nothing is laid out again.
- Red as a fill is right only here: it lasts as long as the finger holds it.
- Coming back short, it springs home without a wobble.
- Committed, it goes out the way it went, carrying the finger's speed. The
  spring counts as done once the row is out of sight, not when its tail comes
  to rest.
- The gap it leaves closes and the row fades with it, as one motion rather
  than two: the close starts 90ms into the way out. Being on screen already,
  the close eases in and out.
- Under reduced motion it jumps home, and goes at once. This is read as it
  moves, in the browser only; a render reads it through `useReducedMotion`.
- On the server there is no window, so a row draws as it would at rest.
- While a finger moves it, it carries `data-swiping`, so a pressed look inside
  can step aside.
