# The Overlay and the Inspector

DevTools for a Kabuki app is two parts. The **Inspector** shows the app:
its Actors, its Scenes, its fake world and a console. The **Overlay** is how
the Inspector sits over the app in its own page. Both are Kabuki apps of
their own that read and move the app only through `KabukiSession`, so the
Inspector is the same over the app, placed in a page with `KabukiPanel`, and
in DevTools, for an app open on another device. Why it is split this way is in
[ADR 0006](./adr/0006-an-overlay-with-the-inspector.md).

## The Overlay

`KabukiDevtools` draws it over the app.

- **On a phone** it has no button. A swipe up with three fingers, starting
  in the bottom quarter of the screen, opens it over the whole screen. The page follows the
  fingers as they move; past a quarter of the screen it pulls back harder,
  and "DevTools" fades in. Let go past that quarter, or flick, and it opens;
  let go before, and it slides away.
- **On a desktop** `Ctrl /` opens and closes it, or the keys the app gives as
  `shortcut`: `mod+shift+d`, where `mod` is Ctrl or ⌘. With `button: true` a
  button in the corner opens it too. It is a column on the right, and the
  page makes room for it. Its left edge is dragged, or moved with ← and →
  once focused, to make it wider or narrower.
- Only its × or Escape closes it. Escape first goes back from an Actor that
  is open.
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
- It comes back open or closed, at the width and the tab it was left at,
  kept under the `storageKey` it is given. A kept tab it no longer has is
  dropped, and it opens at Actors.
- While a box is on the page, or Pick waits for a tap, a phone's Overlay
  steps aside so the page can be seen and tapped, with **Back to DevTools**
  at the bottom. A desktop's column stays.
- The Inspector lives only while the Overlay is open: closing it stops every
  call it makes, and what was open in it is gone. The app's Recorder starts
  the first time it reads the History, unless `connect` started it when it
  dialed.

## The Inspector

Tabs: **Actors**, **Scenes**, **World** and **Console**. Scenes and World are
there only when the app runs in a FakeWorld. Until it has heard from the app,
it shows a spinner where the tabs go, so no tab appears late. Placed with
`KabukiPanel`, it fills the box it is given, with its tabs at the top.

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
  Failed". Each is drawn as a World control is: **Send**, `true` and `false`,
  its options, or **Send…** with a Dialog.

### Scenes

The moments the app can be taken to.

- Each way the app opens is a card. Its head, with ▶, plays it; the Scenes
  that follow it are rows in the card, each indented under the one before,
  and a row plays its Scene. A Scene played starts the app over and does each
  step on the way to it.
- Isolated Scenes, one Actor mounted alone, are not here: without the app
  around it, such an Actor can need what only the app gives, so they play
  only headless, in a test.
- The row the app is at, or is being played to, is tinted and marked. One that
  failed shows ✗ and why, on its row.

### World

Every Fake in the world, as a card. Tap its head to open it.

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
hundred are kept while the Overlay is open.

## What it leaves out

What each Message changed, and Time Travel, are not in the Inspector. An
agent reads them with the `kabuki_*` MCP tools, from the same calls.
