# How the Patterns feel

Each Pattern is a Swipe with its own rules. This page holds the reasons for
the numbers and choices in `src/patterns/` and `src/swipe/`.

## The Swipe

- It locks once the touch's Direction is read, and decides at the first
  finger lifting, so a two-finger Swipe is judged as its fingers leave.
- A Swipe with `from` owns every touch that lands at its edge, over any
  element that scrolls. It takes no touch that lands anywhere else.
- Velocity is measured over the last few moves. While the fingers rest it
  is read again on a timer, so it falls to 0 once they have rested: a
  release after a rest places, and does not throw.
- `reversal` is a change of mind: fingers that came back that far from the
  furthest point they reached Cancel, `reversed`, whatever the Commit rule
  says.

## Where letting go acts

One rule, for everything that moves with a finger: the Sidebar, the Back and
Forward Swipes, and any Swipe given `travel`.

- It acts when `offset + velocity × 0.15s` reaches 40% of the way, or on a
  500 px/s flick. A half was too far for a thumb on a wide phone, and a third
  went off by accident.
- It stays when the finger was moving back faster than 100 px/s, or came back
  more than 10px from the furthest point it reached.
- `onPass` tells of the point as the finger crosses it, by place alone, as a
  speed rises and falls many times in one Swipe. A flick that acts short of it
  is told of as the finger lifts, so every act is felt once.

## The Sidebar

- Its springs are drawer-fast with no bounce. Shutting is quicker than
  opening, as the eye has already moved on. A Swipe's velocity still
  carries into either. `visualDuration` slows both for a panel that takes the
  whole screen's place, where drawer-fast reads as a jump.
- Let go short, or brought back, it returns to how it was, open or closed.

- Fingers take it from wherever it is, even mid-spring. Opening Swipes are
  measured toward open, closing ones toward closed.
- With `stretch`, a Swipe toward open while it is open pulls it past open,
  with capped tension, and it springs back on release.
- Its side's edge is its own, open or closed. A swipe there while open does
  nothing, which beats the browser going back a page
  ([ADR 0014](./adr/0014-a-sidebar-always-owns-its-edge.md)).
- A one-finger touch landing in its edge strip is its zone's, even where a
  zone inside wants that Direction, so a swipe from the edge always moves it
  ([ADR 0015](./adr/0015-a-swipe-from-the-sidebars-edge-always-moves-it.md)).
  A touch with more fingers is left to the zones, for gestures such as a
  resting thumb.
- When the window is resized while it spans the screen, open and closed
  move. It is put back where its state says, at once, or a closed sidebar
  would read as part open. Not while fingers hold it.

## The Back and Forward Swipes

- The screen leaves and springs back on one spring, `visualDuration`
  0.2 with no bounce, seeded with the finger's speed: the same one web-platform
  uses for anything a finger lets go of. Leaving is quicker than any screen
  comes in.
- `onBack` runs once the screen is 98% gone, not when the spring comes to
  rest. A spring with no bounce creeps the last pixels for about as long
  again as it took to look gone, so waiting for its rest held up whatever
  the app did next by 300ms.

- Fingers take the screen from wherever it is, even short of rest while it
  still settles in from a back. It follows from there. Only past where it
  was taken, or past rest, does it give with tension.
- A one-finger touch landing within 24px of the left edge is the Back
  Swipe's, even where a zone inside wants a swipe right
  ([ADR 0018](./adr/0018-a-back-swipe-owns-its-screens-left-edge.md)).
- The Forward Swipe goes forward at once, with `in` left where it was, as
  the caller draws the rest of the way in.

## Pull to Refresh

- It starts only where the list is already at its top, since a list that
  can still scroll keeps the touch.
- Under reduced motion it jumps where it would spring. Only a Gesture moves
  it, so that check runs in the browser alone, and on the server it is idle.
