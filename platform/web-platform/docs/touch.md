# Touch guidelines

How a Web Platform app behaves on a device with no keyboard. Words are the
glossary's: see [CONTEXT.md](../CONTEXT.md) and, for Code, `apps/code/CONTEXT.md`.

## Which test decides what

- **Behaviour follows input.** A touch screen is touch until keys are used: a
  key pressed outside a field marks `<html>` `data-keyboard`, and the next
  touch takes it off again. Only a device with no touch screen and a mouse
  that hovers starts as a keyboard one. Without a keyboard it gets gestures and
  no auto-focus. Vim Mode and the keys' status line
  are off there, however wide the screen.
- **A Picker follows the input that opened it**, not the device: keys, a mouse
  or a touch (`pointerType`, a pen counted as a touch). See Choosing from a
  list.
- **Layout follows width.** Below the Sidebar's breakpoint it is a drawer
  that opens with its Sidebar Effect; above it, beside the page.
- Never use `useIsMobile` to decide behaviour, only layout.

## Focus

- No focus ring or lit border on touch. While the input last used is a touch
  (`data-input="touch"` on `<html>`, kept by `DEVICE_SCRIPT`), the
  `focus-visible:` and `focus-within:` variants and the `focus-ring` utility
  draw nothing. Keys and a mouse still see them.
- Nothing takes focus on its own. The keyboard rises only when the user taps a
  field or a button made to start typing.
- A component may opt in to focusing a field as it opens. It then appears at
  once, with no animation, and focuses after it is on screen. iOS moves a
  layer that is still animating when a field inside it takes focus.
- iOS raises its keyboard only for focus given in a tap, and a layer is on
  screen only after the tap that opens it. So on touch a layer never focuses
  its field as it opens: the user taps the field.
- While a field has focus, nothing animates: open, close and resize jump.

## A drawer or a dialog

- **Nothing to type: a drawer**, `<Dialog phone="drawer">`.
- **A field anywhere in it: a dialog at the top**, `<Dialog phone="top">`,
  even when the field shows only after a tap. It is as tall as what it holds,
  with nothing to scroll unless the screen is too short for it. While the
  keyboard is up it keeps to the room over it, scrolling there, with the
  field at its top. Before the keyboard's height is known it keeps to a little
  over half the screen, on the press, before the focus, so iOS finds the field
  clear of the keyboard and never moves the page. Put its title and main
  button in a `DialogBar`, which holds at the top. On touch no field has focus
  as it opens, so the whole box is seen first.
- Never put a field in a drawer. It sits where the keyboard rises, and would
  have to climb over it.
- The Launcher holds a field, its dock, and keeps to the same reason: on a
  phone it is the whole screen, so the field sits at its foot and rides the
  keyboard up. Sending lets go of the field, so the keyboard goes down and
  the reply can be read.

## The keyboard

The page never fights the phone. Who moves it depends on where it runs:

- **In a browser, a PWA included, the browser moves the whole page** up with the
  keyboard and back down, header and all, as it does by itself. The page makes no
  room, and is asked nothing: no `interactive-widget`, no `preventScroll`, no drag held
  back. Never guess the keyboard's height or scroll the page back: a browser says how tall it is
  only once it has stopped.
- **In an app's shell, the page makes the room itself**, so its header never moves.
  The shell says how tall the keyboard is as it starts to move.

`watchKeyboard` follows the shell. The Document starts it, and a page without one starts it
itself.

- It puts how much of the page the keyboard covers on `<html>`: `--keyboard-height`,
  and `data-keyboard-open` while it is up. A browser sets neither. A page made shorter
  for it, such as a frame, has `data-keyboard-open` with a height of `0px`.
- What has `data-keyboard-rides`, such as a `Composer`, glides to its new place as the
  page makes room, by a transform alone. Under reduced motion it is simply there.
- A page in a frame starts `watchKeyboard` too. The page around it keeps the
  frame above the keyboard, by a padding of `--keyboard-height`, and the page
  inside sees its frame shrink. `keyboard-room` is too little there: the frame
  may reach the screen's edge, with no safe area at its foot. Connect does
  this for its Apps.
- `keyboard-room` goes on the one column that fills the screen, such as a
  Page, a Connect app's PageShell or the Launcher's whole screen. Its foot
  moves up over the keyboard in one step, what scrolls above it gives up
  the room, and the header stays. The room is never animated: that would
  lay the whole page out on every frame. Never on two columns, one in the
  other.
- `keyboard-open:` styles anything else while the keyboard is up, and
  `useKeyboard()` gives `{ open, height }` to code that needs it.

## Choosing from a list

A Picker is drawn as the input that opened it asks, whatever the device:
keys, a fuzzy list in the middle, search focused; a mouse, a popover by its
button, search focused; a touch, its Picker Mode, nothing focused. A device
with a keyboard opens a Picker in its Picker Mode when it is tapped. The rest
of the screen dims behind every Picker, and a tap or click there closes it.

Whoever opens a Picker chooses its Picker Mode for touch:

- **Drawer** for a few choices with nothing to type: effort, permissions,
  Session Actions, the Draft's Quick actions. It rises from the bottom, animated,
  and closes on swipe down, a tap outside, or a choice that finishes it.
- **Dialog** for a list worth searching: projects, folders, models, Sessions,
  Skills. It sits at the top with the search box above the list, so the
  keyboard never covers a row. It appears and goes with no animation. Its
  search box is not focused unless the Picker opts in. A tap outside with the
  search box focused only takes focus away; a tap outside with nothing focused
  closes it. No swipe closes it.

## Gestures

- **Every swipe and drag goes through use-gesture,** never a library's own
  drag code or listeners of a component's own. use-gesture follows each
  finger to its lift even when the element it landed on leaves the page,
  and decides once which one swipe, or the browser, takes a touch. Two
  systems would each take the same finger, and one that misses a lift is
  stuck. The Drawer, Tabs, the stack's back swipe, the Sidebar and swipe
  rows all use it. A long press is UI SDK's, as below.
- Swipe right opens the Sidebar, swipe left closes it, whatever its Sidebar Effect.
- Swipe a Session row left to right to Settle it; on a Settled row, to
  un-Settle it. It commits past about 40% of the row or on a fast flick, slides
  out with a spring, and offers Undo for 5 seconds. Its Connection is asked at
  once, and Undo asks it back.
- Pull down at the top of the Sidebar to Reload. Scrolled down, the Sidebar
  scrolls instead, wherever the finger lands, a Session row included.
- Swipe down closes a Drawer.
- A long press on a thing opens its actions, through `ContextMenu`: it sinks
  while it is held, and the menu opens after 350ms. Once the
  menu is open, the finger still down neither scrolls nor swipes.
- That same finger may slide to an action, which is marked under it, and lift
  to run it, so hold, slide and lift is one movement. Lifted away from the
  menu it closes, and lifted where it was the menu stays, to be tapped.
- The long press is 350ms, timed by UI SDK's `bindHold` as its own menu holds
  for 500ms, which felt slow. It is dropped past 10px of movement,
  and its release never also clicks. The area waits 100ms before it sinks,
  so a scroll or a tap never moves it, and it buzzes where a page can. While
  the menu is open the area stays bright, so it is clear whose menu it is.
- React's `touchmove` is passive and cannot stop the page scrolling under an
  open context menu, so `ContextMenu` listens itself. A Gesture Zone drops the
  touch on its own.
- Every gesture follows the finger and settles with a spring (`motion/react`),
  and jumps instead under [reduced motion](blocks.md#settle), where a busy spinner holds
  still.

## Size and style

- Every control is at least 44px on touch; the main action of a screen, such as
  the Draft's microphone, is the largest thing on it. With no keyboard that
  holds at any width, a tablet's included: compact sizes are for a keyboard
  (the `keyboard:` variant), not for a wide screen.
- What a swipe does must also be reachable without one: a screen reader cannot
  swipe, so the button a keyboard sees stays there for it, out of sight.
- Fewer, larger buttons over rows of small ones. Anything secondary goes in a
  Drawer behind one button.
- Fields are 16px or larger, so iOS does not zoom.
- Respect the safe areas at every screen edge:
  `var(--safe-top)`, and the same for the other three. `ui/styles.css` sets them
  to what the device says. That is 0 inside a frame, so a page in one, such as
  an App in Connect, sets them on `<html>` to what its host says.
