# The story of use-gesture

use-gesture has one job: let a web app own a touch without breaking the
browser. A finger that swipes a sidebar open is the app's. A finger that
scrolls a list, taps a link or swipes back a page is still the browser's.

## One swipe, followed through

A phone shows an inbox. A finger lands on a row and moves left.

1. The touch input hears the finger land, on the window, before anything in
   the page can hide it. It hands it to the provider.
2. The provider finds the zones around the finger: the row, the list, the
   app. Every listener of those zones hears the Gesture start.
3. The finger moves. The touch input reads which way it first moved: left.
   The provider asks the zones, innermost first, who wants a left. The row's
   Swipe does, so the row takes the touch. The list and the app drop it.
4. The browser is held back from the touch, so nothing scrolls.
5. The Swipe follows the finger as Motion values, so React never draws
   again while it moves. The finger lifts past the Commit distance, and the
   row's `onCommit` runs.

Had the finger moved down, no zone would want it, the list would scroll it,
and the Gesture would end, interrupted.

## The parts

```text
gesture               follows every finger: the provider, zones, useGesture
  provider            runs one Gesture: who hears it, who takes it
    pointers          every finger of the Gesture, as plain data
    touch-input       reads the page's touches and holds the browser back
      direction       which way a touch first moved
  motion-pointers     the fingers as Motion values
swipe                 the Swipe Recognizer: fingers moving one way
  rules               when a Swipe Commits, Cancels, and how fast it moved
patterns              whole behaviours, each made of a Swipe
  sidebar             a panel swiped open or shut from one side
  back-swipe          a stacked screen dragged off to go back
  forward-swipe       the screen just left, drawn back in to go forward
  pull-to-refresh     a swipe down at the top of a list
```

These are the three layers of the [SKILL.md](../SKILL.md): Gestures,
Recognizers and Patterns. An app reaches for the highest one that fits.

## How they work together

`gesture` knows nothing of what a touch means. It reports every finger and
lets the listener decide. `swipe` reads one meaning from it: fingers moving
one way, with a live offset, a velocity, and a Commit or a Cancel as they
lift. Each Pattern is a Swipe with its own rules: where it starts, how far
it moves, and where it springs to when let go.

How the browser and the provider share a touch, and why each rule is there,
is in [docs/touch.md](./touch.md). How each Pattern feels in the hand is in
[docs/patterns.md](./patterns.md).

## The doors

A part uses only the parts below it. Two parts are used from beside, so each
is a door, named in [monoverse.json](../monoverse.json):

- **gesture**: the Swipe reads its fingers from `useGesture`. The Sidebar
  and the Back and Forward Swipes also listen to the whole Gesture, to guard
  their edge.
- **swipe**: every Pattern is a Swipe, and an app may build its own Swipe
  with no Pattern.

There are no exceptions.

## Where a change goes

| A change like this                         | goes here                      |
| ------------------------------------------ | ------------------------------ |
| A new browser quirk in how touches arrive  | `gesture/provider/touch-input` |
| Which zone takes a touch                   | `gesture/provider`             |
| A new value on each finger                 | `gesture/provider/pointers`    |
| A Swipe Commits on a new rule              | `swipe/rules`                  |
| The Sidebar springs shut faster            | `patterns/sidebar`             |
| A new Pattern, such as a sheet swiped down | `patterns`, beside the others  |
