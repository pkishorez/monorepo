# The DevTools Panel

The Panel answers three questions about a running app: where it is, what it
lives in, and what is inside it and can be done now. It is a Kabuki app of its
own that reads and moves the app only through `KabukiSession`, so it is the
same over the app and in DevTools, for an app open on another device.

## Where it sits

- On a phone it is a sheet at the bottom: minimized, a little over half the
  screen, or all of it. It is dragged between them, flicked, or moved with its
  two buttons. On a desktop it is a column on the right, and the page makes
  room for it.
- Minimized, it is one small button in the corner, or Ctrl+/. It stays clear
  of the page's Dock and of its Launcher.
- It comes back at the size and the tab it was left at, kept under the
  `storageKey` it is given. A kept tab it no longer has, such as the old
  `outline`, is dropped, and it opens at its first tab.
- Escape does one thing at a time: it closes a form, then the drawer over the
  Panel, then takes the box away, then minimizes.
- Placed inline, as DevTools places it, it fills the box it is given and
  scrolls on its own, with its tabs at the top and no sheet or column of its
  own.
- A page DevTools opens to show the app, with `askingFor(page, name, {
  embedded: true })`, carries `kabuki-embedded=1`. There `KabukiDevtools`
  draws no Panel, since DevTools draws its own beside the page; `connect`
  dials DevTools all the same.

## Tabs

**Scenes**, **World** and **Inside**. Scenes and World are there only when the
app runs in a FakeWorld; with none, Inside is the only one. Over the app in
its page there is **Remote** too; in DevTools there is not.

## Scenes

The moments the app can be taken to.

- At the top, one line in a box says where the app is: **At:** a Scene, once
  one is played, or **Moved on from:** it, once anything else changed the app
  or its world: an action Sent, a control run, or the app's own work. Its
  **Start over** plays that Scene again. Before any Scene is played there is
  only **Start over**, which begins the app and every Fake again.
- Each way the app opens is a card. Its head, with ▶, plays it; the Scenes
  that follow it are rows in the card, each indented under the one before,
  and a row plays its Scene. A Scene played starts the app over and does each
  step on the way to it.
- Isolated Scenes, one Actor mounted alone, are not here: without the app
  around it, such an Actor can need what only the app gives, so they play
  only headless, in a test.
- The row the app is at, or is being played to, is tinted and marked. One that
  failed shows ✗ and why, on its row.

## World

Every Fake in the world, as a card. Tap its head to open it.

- **State**: what it holds now, as `key: value` lines.
- **Controls**: each drawn from what it takes. One that takes nothing is the
  whole row and runs at once. One that takes one Boolean shows `true` and
  `false`; one that takes one choice shows each option; a tap runs it with
  that value. Anything else is **Send…**, which asks in a Dialog. Each says
  what it does under its name.

Running a control changes the world under the app as it is, and starts nothing
over. As the app starts over there is no world for a moment; the Panel keeps
the last one it heard of, so its list never empties and fills again.

## Inside

The app's Actors as a tree. A long list of keyed Children is folded to one
line.

- **Tap a row** and what is under it opens or closes, and nothing else.
- Beside its name, the State it is in: amber while it works, red once it
  failed.
- **The target** draws a box around the Actor on the page, with its name.
  Tapping it again takes the box away. At full height the Panel comes down to
  half, and the page scrolls the Actor clear of it. An Actor that draws
  nothing has no target.
- **The count**, `n/m`, says how many of its described Messages its State
  takes now, of how many it has. Tap it, and a drawer opens over the Panel
  with its actions. With none to take now it cannot be tapped; an Actor with
  no described Messages has none.

### Its actions

Every Message the Actor takes that has a `description`, under its `title` or
its tag in words, in two groups: **Now**, the ones its State takes, and **Not
now**, faded, each saying which State takes it: "Only while Failed". Each is
drawn as a World control is: **Send**, `true` and `false`, its options, or
**Send…** with a Dialog, at the top of a phone, clear of the keyboard. The
drawer stays open after an action and the State changes beside the Actor's
name. Closing it leaves the tree as it was.

## Remote

Whether DevTools sees the app: connected, with the name it has there and its
address to copy or open; looking, with how to start DevTools; or off.

## What it leaves out

Models, Props, Workers and what each Message changed are not in the Panel.
An agent reads them with the `kabuki_*` MCP tools, from the same calls. Why is
in [ADR 0004](./adr/0004-the-drawer-says-what-can-be-done.md).
