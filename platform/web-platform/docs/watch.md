# Watch

How the Watch moves, and why. The gestures themselves are in
[touch.md](./touch.md).

- It is one Gesture Zone over the whole screen, trapped, so a swipe on it
  never reaches the page's own zones, such as a stack's back swipe. It lets
  every press through but its own parts', so a minimized Watch leaves the
  page usable.
- The video is drawn once, in a box of its own over the page, and only ever
  moved by a transform. Its box is laid over an empty stage at the top of
  the page, and minimized it is scaled from its top left corner onto an
  empty slot in the mini player. Both are measured, so the layout of each
  is CSS alone, and the video's corners are drawn as round as the box it is
  on its way to. Moving it any other way, into the mini player's own markup,
  would draw a new video element and stop it.
- One value, from 0, full, to 1, minimized, places the video, fades the
  page and its details, and shows the mini player. A finger sets it 1:1:
  the video's top follows the finger exactly, from the stage down to the
  slot. Two more values lift the page (it comes in from below, or gives
  with tension when pulled up) and sink the mini player (swiped down to
  close).
- The page's color stays until a third of the way down, then fades, and its
  details fade faster, so the app shows through only as the video nears the
  mini player.
- Let go, it goes on as the Drawer's sheet does: past 35% of the way with
  its momentum, or on a 500px/s flick, unless it was moving back or the
  finger came back more than 10px. It settles on `SPRING`, seeded with the
  finger's speed. A press that opens it again comes in on a spring of
  0.25s.
- `onMinimizedChange` is called when the change is decided, not when it
  ends, so what the app changes with it, such as Connect's tab bar, moves
  at the same time. `onClose` is called once the mini player is 98% of the
  way out.
- Escape is from the keyboard, so it minimizes at once, with nothing
  moving. It leaves Escape to a dialog, a menu or a list open over the
  Watch.
- The details are the one thing that scrolls. Scrolled down, a swipe down
  scrolls them back; at their top it moves the page.
- Under reduced motion a finger still moves it, but letting go, a press or
  a close swaps the page and the mini player at once, and what comes in
  fades in 200ms.
- A mouse never swipes it. From 768px the page is a large page in the
  middle over the dim, and the mini player a card at the bottom right.
- The play button in the mini player plays the first `<video>` in `video`,
  and follows it as it plays and pauses. A player that is not a `<video>`
  gets no play button there.
- It is drawn in the browser only, after hydration, as the dim is.
