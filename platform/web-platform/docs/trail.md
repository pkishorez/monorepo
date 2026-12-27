# Trail

How the Trail block behaves, and why. How to use it is on its
[docs page](../../../apps/docs/src/client/views/web-platform/articles/blocks/trail/trail.mdx).

A Trail is for going deeper: a project, its worktrees, an app in one of them.
Its one idea is that **the way back costs a move, never a hunt**. On a phone
the move is a swipe, from anywhere. On a desktop it is the cursor, to the
left. Nobody aims for a Back button at the top of the screen.

## The rules on a desktop

From 768px. Each rule holds on its own.

**What lies where**

1. **Left to right is depth.** The first screen is at the left, and what was
   opened last, the newest, is at the right.
2. **Size is depth too.** The newest is full size, from the top of the window to
   the bottom. Each one before it is 5% smaller, down to 85%. The cursor never
   changes a size.
3. **Each lies over the one before it**, always, with room to spare too, so two
   open look like the same thing as ten.
4. **They stay around the centre** as one group, which grows at both sides. With
   `align="start"` they start at the left.
5. **What doesn't fit folds.** The one before the newest shows up to 70% of
   itself, the one before that a quarter, and the rest are strips with their
   names.
6. **One width for all**, 55% of the room, from 360px to 760px. It comes from the
   window, never from how many are open.

**The cursor**

7. **Resting on an earlier screen slides the later ones to the right**, until it
   is whole, to be read and used. It stays where it is, and nothing changes
   size or goes over another. The others fade by how far they are from it, and
   part of each stays in sight.
8. **Passing over does nothing.** A rest is 60ms.
9. **Leaving the Trail changes nothing.**

**A click**

10. **On an entry, opens it at the right**, in place of what was open from there.
    The later screens slide back at once and the new content fades in. A click
    on the entry that is open already only slides them back.
11. **On anything else, does only what it does.** Stop stops an app. A click
    never closes a screen.
12. **A right-click on an earlier screen goes back to it**: everything opened
    from it closes. A thing with a context menu of its own, a field, selected
    text and the newest screen keep their own menu.
13. **What a click opened stays whole** until the cursor has left the screen
    that was clicked. Else the smallest move would slide it away.

**Going back**

14. **Esc or × closes the newest.** The one before becomes the newest, and grows
    to full size.

**What is closed**

15. **The app says whether a closed screen is kept.** `TrailNext` with a screen
    and `open` false keeps it, out of reach: its scroll, what
    was typed and what was opened from it are as they were.
16. **Each screen keeps one**, the last opened from it. Opening another replaces
    it, so there is never a pile. Several levels can still be closed and brought
    back one by one, as each keeps its own.
17. **On a desktop it comes back with a click** on its entry. There is no swipe.
18. **It goes quiet, by the app.** A closed screen still runs. `useTrailOpen` is
    false in it, so a video there pauses. One that is only covered is still open.

## On a phone

It is a Stack: one screen at a time, full size. A tap opens the next, and a
swipe right from anywhere closes it. If the app keeps it, a swipe left from
anywhere draws it back in, under the finger. While one is kept, 12px of its
edge rests at the right of the screen, from top to bottom, with a small grip:
the only sign of the swipe, and the same edge the finger then pulls. On a desktop there is none.

Without a cursor on a wide screen, a tap on an earlier screen slides the later
ones aside, and × closes. The keyboard's focus does what the cursor does.

## How it moves

| What                       | How                                                             |
| -------------------------- | --------------------------------------------------------------- |
| A screen opens             | From 32px to its right, fading in over 200ms, `ease-out`        |
| The earlier ones make room | `SPRING`, at the same moment                                    |
| Slid aside, and back       | `SPRING`, from wherever it is, so it can turn back midway       |
| Closed with ×              | 16px to the right, fading out in 150ms, as the others come back |
| Closed with Esc            | Gone at once; the others come back with `SPRING`                |
| Another row clicked        | Back with `SPRING`, while the new content fades in over 200ms   |
| The page opens with it     | Nothing moves                                                   |
| Reduced motion             | It only fades                                                   |

## Designing for it

- Lay each screen out for 360px, and let it stretch to 760px. A row has
  a name, a line under it and at most one button; the rest is on the screen the
  row opens.
- Mark the open row `aria-current="page"`, so the way here is seen in every
  earlier screen.
- Give each screen the `name` of what it shows. A new `name` is new content: it
  fades in, and is brought to the reader.
- Every opened screen is a `Trail` with a `TrailScreen`, the last too: that gives it a
  place behind the others, and its strip a name.
- Start a row with what names it. A screen behind shows its left part first.
- Two to four screens. Deeper than that, the thing opened is a place of its
  own and starts its own Trail.
- One Trail goes one way, deeper. Things side by side that are equals, such as
  two versions of one page, are not a Trail.
