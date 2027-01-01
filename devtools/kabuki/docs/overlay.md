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

- **A floating button** shows and hides the Flows, at once and with no motion.
  Drag it anywhere: it stays there. While a Flow plays, a ring around it fills
  step by step. `Ctrl /` does the same.
- **The Flows are a card** beside the button, and on a phone as wide as the
  screen. The app is dimmed while the list is open, and clear while a flow plays.
  A tap on the dimmed app, or Escape, closes the card.
- **Pulled down with a finger** it is put away, from anywhere on it that has
  nothing left to scroll. What plays goes on.
- It is above all else on the page. When the app opens a dialog or a popover,
  DevTools comes back over it.

## The Flows

What the app can play: its [Flows](../../../foundation/kabuki/docs/flows.md).

- **Changed** is on top when an agent flagged flows with `flows_build`: the ones
  its work touched, under the group each is in. Tick one off once it is checked;
  the ticks are kept on this device until other flows are flagged.
- **Flows** are in groups, as deep as the app has them, each fold closed at first.
  Under a name, **Starts with** says how the app is as it opens: who is signed in,
  and what is there.
- **Tap a flow and it plays**: the app opens anew on fresh Fakes, at **Instant** or
  0.5 to 3 times as fast as it would really be. **‹** goes back to the list, where
  it was left.
- **Run all**, or ▶ on a group, plays each at Instant and marks it passed or
  failed, with why. What `flows_test` played is marked the same.
- **New flow** puts one together: it begins with how the app opens, and **Add
  step** lists only what may happen next.
- **A cursor shows what it touches**: it glides to a button, goes down on it and
  springs back up, and the button sinks under it with a ripple inside. What is out of
  sight is scrolled to first. On a field it goes away while the words are typed
  at a person's pace, with the field lit around its edge, and is back when they are done. What a Fake does, such
  as the phone's back, has none. It stands still while paused, and Instant has none.
- **Sounds**, the speaker on an open flow, makes its clicks and typing heard. It is off
  until turned on, and kept on this device. An iPhone set to silent stays silent.
  Turned on from another page, they are heard once the app's own page was tapped.
- **The timeline** goes back and forth: tap any step, a part of the bar, or **Step
  back** and **Step forward**. The app is opened anew, gets to where that step begins
  at once, and plays on, or stands still when paused. **Pause** stops the app's time.
  Instant can't be paused.
- **While it plays the card is one small strip**, so that the app stays in sight:
  **Pause**, the step it is at with what it does, and the bar. The app shows through it. **All
  steps** opens the timeline, with the speed and the way back.
- **The bar and the ring round the button say the same**: the steps done, and how
  much of the step it is at. A dot on the bar is where it is now.
- **With a finger**: swipe right goes back, from what plays to the Flows, which are where they were left. On the small
  strip a swipe left or right goes a step on or back, one up shows all
  steps, and one down there makes it small again. A finger along the bar shows
  each step it is over, and goes to the one it leaves at. Each has a button too.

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
