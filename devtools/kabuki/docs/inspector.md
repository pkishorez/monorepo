# The Overlay and the Inspector

DevTools for a Kabuki app is two parts. The **Inspector** shows the app:
what it can play, its fakes, its Actors and a console. The **Overlay**
is how the Inspector sits over the app in its own page. Both are Kabuki apps
of their own that read and move the app only through `KabukiSession`, so the
Inspector is the same over the app, placed in a page with `KabukiPanel`, and
in DevTools, for an app open on another device. Why it is so is in
[ADR 0006](./adr/0006-an-overlay-with-the-inspector.md) and
[ADR 0013](./adr/0013-a-button-and-a-card-that-asks-one-question.md) and
[ADR 0014](./adr/0014-a-story-told-by-picking-what-happens-next.md).

## The Overlay

`KabukiDevtools` draws it over the app.

- **A floating button** shows and hides it, at once and with no motion. Drag
  it anywhere: it stays there. While a Flow or a Move plays, a ring around it fills
  step by step. `Ctrl /` does the same, or
  the keys the app gives as `shortcut`: `mod+shift+d`, where `mod` is Ctrl or
  ⌘.
- **Over an app on fakes it is a card** beside the button: the ready flows,
  in groups, and a button for a new one. For an app without Flows, a button for
  each Move, how fast they go, and **Go to**, a menu of the Scenes. The app
  stays in sight. **All of DevTools**, at its corner, shows the
  whole Inspector, and **Make it small** brings the card back.
- **On a phone the card is as wide as the screen**, and pulled down it is put
  away, from anywhere on it that has nothing left to scroll. What plays goes on.
- **Whole**, it is the full screen on a phone, and a column on the right of a
  desktop that the page makes room for. The column's left edge is dragged, or
  moved with ← and → once focused. The button is then out of the way: its ×
  or Escape closes it. Escape first goes back from an Actor, a flow or its
  timeline that is open.
- Its header, the Link, says what the page's Tab says: its name and URL
  once connected, with a link to open it in DevTools and **Change URL**;
  looking for DevTools at its URL; "DevTools isn’t running at <url>." with
  **Retry** and **Change URL** while it waits to dial again; "DevTools
  refused this page." with why, older or newer, while it waits for **Retry**;
  or "Not connected to DevTools.", with how to switch it on in a production
  build. When another tab has the app's name it says so and offers
  **Take over** or **Use a new name**; when another tab took the name over,
  **Take back**. **Change URL** is a Dialog at the top on a phone, with a URL
  and a token, and **Use default**. The header keeps one height in every
  state.
- It comes back as it was left: the same tab, scrolled to the same place.
  After a reload it is open or closed, as wide, and with its button where it
  was, kept under the `storageKey` it is given, and shows Play.
- On a phone it steps aside, so the page can be seen and tapped, while a box
  is on the page, while Pick waits for a tap, and once a Move plays or a
  Scene is gone to. The button brings it back, and it comes back by itself
  when a step fails, saying why. A desktop's stays.
- The Inspector lives as long as the page, hidden or not. The app's Recorder
  starts the first time it reads the History, unless `connect` started it
  when it dialed.

- It is above all else on the page. When the app opens a dialog or a popover,
  DevTools comes back over it.

## The Inspector

Tabs: **Play**, **Fakes**, **Actors** and **Console**. Play and Fakes are
there only when the app runs in a FakeWorld. Until it has heard from the app,
it shows a spinner where the tabs go, so no tab appears late. Placed with
`KabukiPanel`, it fills the box it is given, with its tabs at the top.

### Play

What the app can play: its [Flows](../../../foundation/kabuki/docs/flows.md).

- **Flows** are in groups. Tap one to see its steps. **Run all**, or ▶ on a group,
  plays each at Instant and marks it passed or failed, with why.
- **A flow** is a numbered list. Tap a step to play from there.
- **Add step** lists only what may happen next, by group. **New flow** begins with
  how the app opens.
- **Play** opens the app anew on fresh Fakes and plays it, at **Instant** or 0.5
  to 3 times as fast as it would really be. It then shows
  a timeline, with only the step it is at open, and what that does.
- **The timeline** goes back and forth: tap any step, a part of the bar, or **Step
  back** and **Step forward**. The app is opened anew, gets to where that step begins
  at once, and plays on, or stands still when paused. **Pause** stops the app's time.
  Instant can't be paused.
- **While it plays the card is one small strip**, so that the app stays in sight:
  **Pause**, the step it is at with what it does, and the bar. The app shows through it. **All
  steps** opens the timeline, with the speed and the way back.
- **The bar and the ring round the button say the same**: the steps done, and how
  much of the step it is at. A dot on the bar is where it is now.
- **With a finger**: swipe right goes back, from the timeline to the steps and
  from the steps to the Flows, which are where they were left. On the small
  strip a swipe left or right goes a step on or back, one up shows all
  steps, and one down there makes it small again. A finger along the bar shows
  each step it is over, and goes to the one it leaves at. Each has a button too.
- **Scenes and Moves**, in the whole of DevTools, are those of screens that have
  not moved to Flows.

#### An app without Flows

A Move is what can happen now, watched at the speed a
person would see it; a Scene is a place to look at, reached at once.

- **Now** has a button for each [Move](../../../foundation/kabuki/docs/scenes.md#moves)
  that can happen from where the app is, all alike. The list
  changes with the app and its Fakes. When more than one Actor has Moves,
  each has its own group.
- **Instant, Fast, Normal, Slow** is how long the gaps between a Move's steps
  last. The app's own animations keep their speed.
- **While a Move plays** its button says the step it is at, with **Stop**, and
  the other Moves wait. When a step cannot be taken, why is shown there.
- **Scenes** is a tree: each Scene under the one it follows, with its Actor
  where that changes. Tap one to start the app over and take it there at once.
- **Play all** plays every Scene, one after another, and marks each passed or
  failed. One that failed unfolds and says why. **Stop** plays no more after
  the one it is at.
- Isolated Scenes, one Actor mounted alone, are not here: they play only
  headless, in a test.
- When nothing can happen now it says so.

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

### Fakes

Every Fake in the app's FakeWorld, as a card. Tap its head to open it.

- **State**: what it holds now, as `key: value` lines.
- **Controls**: each drawn from what it takes. One that takes nothing is the
  whole row and runs at once. One that takes one Boolean shows `true` and
  `false`; one that takes one choice shows each option; a tap runs it with
  that value. Anything else is **Send…**, which asks in a Dialog.

Running a control changes the world under the app as it is, and starts
nothing over. As the app starts over there is no world for a moment; the
Inspector keeps the last one it heard of, so its list never empties and fills
again.

### Console

A field at the bottom runs JavaScript in the app's page. An expression
answers its value, as a browser's console does: `document.title`. Anything
else runs as the body of an async function, so `return` gives the value;
`await` works in both. Enter runs
it; Shift+Enter is a new line; ↑ and ↓ bring back what ran before. Each run
is listed above with what it returned, or what it threw and where. The last
hundred are kept until the page is gone.

## What it leaves out

What each Message changed, and Time Travel, are not in the Inspector. An
agent reads them with the `kabuki_*` MCP tools, from the same calls.
