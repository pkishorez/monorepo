# How a film works

## Writing, then playing

A film's code runs once, from top to bottom, before anything is seen. Nothing
moves while it runs. Each verb, such as `message.travelTo(…)`, only writes one
entry with a start and an end. The finished list is the Score.

Playing asks the Score one question: where is everything at second `t`? The
answer depends on `t` alone, so scrubbing, playing and saving a video are the
same thing, and the same second always gives the same picture.

## When things happen

1. A move starts when the one before it has ended, plus a rest of a third of a
   second.
2. A line starts when everything before it has ended. What is written after it
   happens while it is said.
3. Inside `together`, everything starts at once.
4. `at` pins a move to a second, such as `other.end` or `jump.lands`. A block
   still busy finishes first, and then starts.

`chapter` names the part that starts there, so a viewer can jump to it. A line
with no recording gets a guessed length, so a film plays before
`pnpm generate:voice` has run.

## How things move

- **There is one gravity.** `drop` and `leapTo` use it, so the height alone
  says how long a fall takes, and how hard the landing is.
- **In the air nothing steers.** A leap gets its whole push on the floor, then
  crosses at one speed. `leapTo` goes as high as the edge it lands behind
  needs.
- **A landing is one instant.** The squash, the sound and the give of what is
  landed on all come from it. Nobody lines them up by hand.
- **What stands on a block belongs to it.** A block sent `onTopOf` another goes
  where that one goes, turns and dips with it, until it leaps, travels or
  leaves.
- `soft` on a block says how much it squashes, and `bounce` how much of its
  speed it keeps.

## Live, or as a saved video

A block says what it needs from the browser, and `score.needs` adds that up.
Nobody marks a film by hand.

| Film                   | Chrome 157 and later | Other browsers  |
| ---------------------- | -------------------- | --------------- |
| No HTML in it          | live                 | live            |
| Has a `page`, any HTML | live                 | its saved video |

`missingNeeds(score)` says which it is. `pnpm render` always uses Chrome, so
it can save every film.

## Limits

- **A page is painted by the browser.** Its picture comes one frame after it
  is asked for. Live playback does not wait; a paused picture and a saved
  video do, through `stage.settle`.
- **A page may not hold another site's content**, such as a cross-origin
  iframe or image. Chrome leaves it out.
- **CSS animations are held at the film's second.** Movement a page makes with
  timers of its own cannot be scrubbed; use `frame` instead.
- **three.js 0.187 knows only the first shape of HTML-in-canvas**, which
  Chrome no longer has. So `page` copies the element into its own texture.
- **Four blocks at most throw their own light** at one time.
