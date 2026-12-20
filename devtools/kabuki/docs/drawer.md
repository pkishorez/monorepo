# The DevTools drawer

The drawer answers two questions about a running app: what is here, and what
can it do now. It is a Kabuki app of its own that reads and moves the app
only through `KabukiSession`, so it is the same beside the app and in
DevTools, for an app open on another device.

## Where it sits

- On a phone it is a sheet at the bottom: minimized, a little over half the
  screen, or all of it. It is dragged between them, flicked, or moved with its
  two buttons. On a desktop it is a column on the right, and the page makes
  room for it.
- Minimized, it is one small button in the corner, or Ctrl+/. It stays clear
  of the page's Dock and of its Launcher.
- It comes back at the size and the tab it was left at, kept under the
  `storageKey` it is given.
- Escape does one thing at a time: it closes a form, then the drawer over this
  one, then takes the box away, then minimizes.

## Outline

The app's Actors as a tree, each with the State it is in beside its name:
amber while it works, red once it failed. A long list of keyed Children is
folded to one line.

- **Tap a row** and what is under it opens or closes, and nothing else.
- **The target at its right** draws a box around the Actor on the page, with
  its name. Tapping it again takes the box away. At full height the drawer
  comes down to half, and the page scrolls the Actor clear of it. An Actor
  that draws nothing has no target.
- **The count at its right** says how many of its actions can run now, of how
  many it has: `2/6`. While the row is closed, `+5` is how many can run in the
  Actors under it. Tap it, and a second drawer opens over this one with the
  actions.

### Its actions

Every Message the Actor takes that has a `description`, under its `title` or
its tag in words. One its State does not take stays in its place and says "Not
now", so nothing moves as the app does. One that needs values asks for them in
a Dialog, at the top of a phone, clear of the keyboard. The drawer stays open
after an action and its State changes beside its name. Closing it leaves the
tree as it was.

## Fake world

There only when the app runs in a FakeWorld.

- **Scenes** opens a second drawer with the moments the app can be taken to,
  in two groups: **App**, the ways the app opens and what follows, and
  **Actors**, each Actor's isolated Scenes under its name. Tap a row to see
  what may follow it. **Execute** starts the app over, or the Actor alone in
  its place, sets up its world and does each step. The list stays still as
  it runs. A row played is marked ✓ or ✗, and a ✗ says why on the line under
  it.
- **Fake services** are the app's Fakes. Opened, one shows what it holds now
  and its controls. Running one changes the world under the app as it is, and
  starts nothing over. A Fake not as it began is marked in amber.
- **Start over** begins the app and every Fake again.

As the app starts over there is no world for a moment. The drawer keeps the
last one it heard of, so its list never empties and fills again.

## Remote

Whether DevTools sees the app: connected, with the name it has there and its
address to copy or open; looking, with how to start DevTools; or off. The tab
is not there in DevTools itself.

## What it leaves out

Models, Props, Workers and what each Message changed are not in the drawer.
An agent reads them with the `kabuki_*` MCP tools, from the same calls. Why is
in [ADR 0004](./adr/0004-the-drawer-says-what-can-be-done.md).
