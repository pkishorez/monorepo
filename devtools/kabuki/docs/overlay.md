# The Overlay and the panel

DevTools has two screens for a Kabuki app. Both are Kabuki apps of their own
that read and move the app only through `KabukiSession`.

- **The Overlay** is the app's Flows, over the app on its fakes. DevTools shows
  the same Flows for an app open elsewhere.
- **The panel**, `KabukiPanel`, is a running app's Actors and a console, where a
  page puts it, such as beside a demo in the docs.

What the app's Fakes hold, its Actors and its History are otherwise for an agent,
with the `kabuki_*` MCP tools. Why is in
[ADR 0015](./adr/0015-the-overlay-is-the-flows.md).

## The Overlay

`fakeApp` draws it. A real app has none.

- **It is the opposite colour of the app**: light over a dark app, dark over a light one, so
  it is never taken for a part of it. It follows the app when its theme changes.
- **A floating button** shows the Flows, at once and with no motion, and makes room
  for them. Drag it anywhere: it stays there. While a Flow plays, a ring around it fills
  step by step, and once it ended the button says whether it passed or failed.
  `Ctrl /` shows and hides them too.
- **The Flows are a card** where the button was, and on a phone a sheet from the
  bottom, drawn from the Web Platform as every drawer is. It has one size, whatever it
  shows, and the app is dimmed under it. Its ×, a tap on the dimmed app, or Escape in
  the list closes it, and the button is back.
- **The moment a Flow or a component's states play, the card shrinks to a small player** just above
  the button, or below it near the top of the screen. It moves with the button, and the whole app is in
  sight.
  - **One line says the step**, with the action it is at under it, or the state. A ring beside it fills as the step goes on, and turns
    into a green tick as it ends. Then the next one slides in, and after the last, **All done**.
  - **Tap the line** for all the steps. That list opens next to the line, away from the button: up over
    a player above it, down under one below it, whose two rows then change places. The line never moves. The list
    stays open while it plays and ticks each off, until the line is tapped again. Tap a step or an action to go there.
  - **Back, Pause, Forward, Stop and the speed**, each tap the next one of 0.5 to 3. Once it ended,
    Forward is the next Flow.
  - **Forward does one action and pauses**, also while the Flow plays: the cursor goes there and does it,
    and what comes of it shows. Two taps do two. **Back** pauses where the app was before the last
    action. **Play** goes on from there. Between the states of a component they go to the next and the one before.
  - **Show it all** opens the card, where it was left: at what plays. The same corner of the card
    shrinks it again.
  - **The button** hides the player and shows it again. None of these stops or pauses what plays.
- **Pulled down with a finger** it is put away, from anywhere on it that has
  nothing left to scroll.
- It is above all else on the page. When the app opens a dialog or a popover,
  DevTools comes back over it.

## The Flows

What the app can play: its [Flows](../../../foundation/kabuki/docs/flows.md). There are
two screens, the list and one Flow, and nothing on either moves by itself.

### The list

- **Flows and States** are two tabs, in an app that has component states. On a phone a
  swipe goes between them.
- **Changed** is on top when an agent flagged flows with `flows_build`: the ones
  its work touched, in the same groups as all others, with how many are left to check.
  A flow is ticked off once it was watched to its end and passed, at any speed but
  Instant, or by hand. The ticks are kept on this device until other flows are flagged.
- **All groups start folded**, those of Changed too, as deep as the app has them.
- **Tap a flow** to open it. **▶** beside it plays it at once.
- **▶ on a group**, or on Changed, plays its flows one after another. Changed begins with
  the first that is not ticked off. On a group of components it plays the first of them, over and
  over.
- A mark says whether a flow passed or failed when it was last played, here or with
  `flows_test`. One that failed says why.
- **New flow** puts one together: it begins with how the app opens, and **Add
  step** lists only what may happen next.

### One Flow

- **All its steps**, the first with **Starts with**: who is signed in, and what is there.
  While it plays the step it is at is marked, and one that failed says why.
- **Play** opens the app anew on fresh Fakes, at **Instant** or 0.5 to 3 times as fast as
  it would really be. **Tap a step** to play from there: the app gets to where that step
  begins at once, and plays on, or stands still when paused.
- **Each step unfolds into its actions**, also while it plays: what a person taps, holds and types, and what
  happens outside the app, in the words of the Fake's control. The step it is at is unfolded by itself. Tap an
  action to play from it. Waiting is part of the action before it.
- **The app can't be used by hand while a Flow plays**, also while it is paused, so a stray tap or key
  never sends it the wrong way. A tap on the app shows the small player. **Stop** ends the Flow where it
  is, and the app can be used from there. The Flow stays open in the card, to play again.
- **Nothing that is seen is ever laid over the app.** The small player names a step half a second before its first act.
  Going back plays the app anew, at once, up to that action.
- **What is new is read first.** Before the cursor goes to the next thing, it rests for as long as the
  new words on the screen take to read, 1.5 seconds at most.
- **The states of a component** play in the same small player: only the component changes, and the app
  opens once, before the first. **Play all** shows each for two seconds, over and over. Go to one and
  it stays; **Play** goes on from there. The component can be used by hand, and
  the next state puts it right again. **‹** in the card goes back to the list, and the app opens afresh.
- **Pause** stops the app's time. Instant can't be paused.
- **Next** plays the flow after this one: the next changed one when it was opened from
  Changed, else the next of the list, or of the group that plays.
- **Autoplay** goes on to the next by itself, a moment after one passed. It stops at one that
  fails. It is on when a group is played, and off when one flow is picked.
- **A cursor shows what it touches**: it glides to a button, goes down on it and
  springs back up, and the button sinks under it with a ripple inside. What is out of
  sight is scrolled to first. On a field it goes away while the words come, in three parts
  at most and within 1.5 seconds, with the field lit around its edge, and is back when
  they are done. What a Fake does, such
  as the phone's back, has none. It stands still while paused, and Instant has none.
  It is drawn on a layer of its own, so that an iPhone's Safari has no old pieces of it to
  leave behind as it moves.
- **Sounds**, the speaker, makes its clicks and typing heard. It is off
  until turned on, and kept on this device. An iPhone set to silent stays silent.
  Turned on from another page, they are heard once the app's own page was tapped.
- **‹**, a swipe right or Escape goes back to the list, where it was left, and ends what plays.

## The panel

Two tabs, **Actors** and **Console**. It fills the box it is given.

### Actors

The app's Actors as a tree. A long list of keyed Children is folded to one
line.

- Beside each name, the State it is in: amber while it works, red once it
  failed. It flashes when the State changes.
- **The chevron** opens or closes what is under a row.
- **Tap a row** to open that Actor in full: on a phone as a page over the
  tree, swiped right or **Back** to return; in DevTools as the next screen
  beside it.
- **The target** draws a box around the Actor on the page, with its name.
  Tapping it again takes the box away. An Actor that draws nothing has no
  target.
- **Pick** waits for the next tap or click on the page, and opens the
  innermost Actor drawn there. The tap does nothing else to the app. Escape
  or Cancel stops it. On a desktop a box follows the mouse.

### An Actor in full

- Its name and the State it is in.
- **State**, **Model** and **Props**, as values that fold open, two levels
  deep at first.
- **Workers**: the ones it wants now, with their keys.
- **Actions**: every Message it takes that has a `description`, under its
  `title` or its tag in words, in two groups. **Now** are the ones its State
  takes; **Not now**, faded, each say which State takes them: "Only while
  Failed". Each is drawn as a Fake's control is: **Send**, `true` and `false`,
  its options, or **Send…** with a Dialog.

### Console

A field at the bottom runs JavaScript in the app's page. An expression
answers its value, as a browser's console does: `document.title`. Anything
else runs as the body of an async function, so `return` gives the value;
`await` works in both. Enter runs
it; Shift+Enter is a new line; ↑ and ↓ bring back what ran before. Each run
is listed above with what it returned, or what it threw and where. The last
hundred are kept until the page is gone.
