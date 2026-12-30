# An Overlay with the Inspector in it

**Status:** accepted, replaced in part by
[ADR 0013](./0013-a-button-and-a-card-that-asks-one-question.md): how the
Overlay opens, the Scenes tab, and when the Inspector ends

Replaces [ADR 0004](./0004-the-drawer-says-what-can-be-done.md). What it
says of the calls, the MCP tools and Time Travel stands.

The Panel was a Tray: a sheet at the bottom of a phone, minimized, half or
full, with a button always in a corner of the app. The button sat on the
app's own controls, half a phone was too little to read an Actor, and its
tabs mixed what DevTools is (Remote) with what it shows (Inside). An Actor's
values were left to agents, but people asked for them too. So the Panel is
split in two, and the Tray leaves the Web Platform, which had no other user.
What each part shows is in [inspector.md](../inspector.md).

- **The Overlay is how DevTools sits over the app.** On a phone it is the
  whole screen, opened by a three-finger swipe up that starts in the bottom
  quarter of the screen, so the app keeps every pixel and every tap until
  then, and its own three-finger gestures elsewhere. On a desktop it is a column the
  page makes room for, opened by a shortcut, `Ctrl /` unless the app gives
  another, with a corner button only when the app asks for one. Only its ×
  or Escape closes it. Its header says whether DevTools sees the app, and
  offers to take the name over: that is about DevTools, not the app.
- **The Inspector is what DevTools shows.** Four tabs, Actors, Scenes, World
  and Console, with Scenes and World only on fakes. The Overlay draws it, and
  so do `KabukiPanel` and DevTools' own page, each giving it a `KabukiSession`.
  It knows nothing of where it is drawn but how wide that is.
- **An Actor is read in full again.** Opening a row shows its State, Model,
  Props, Workers and actions, as a page on a phone and beside the tree on a
  desktop. Its values come from `look`, the call an agent already uses.
- **Pick finds an Actor by tapping it.** The page answers `pick` with the
  innermost Actor drawn under the next tap, so a person need not know the
  tree to find what they see.
- **The Console runs code in the page.** It is `evaluate`, which agents
  already had, with what each run returned or threw kept while the Overlay
  is open.
- **The Inspector lives while the Overlay is open.** Closing it stops every
  call it makes, so a closed Overlay costs the app nothing; the tab shown,
  whether it is open and its width are kept in the page's storage.

## Consequences

- The swipe is the one exception to the Web Platform's rule of one system
  for every swipe: it listens to the window's touch events, passively, in
  `actor-overlay/view/three-fingers.ts` alone. `@kestack/use-gesture` cannot
  do it. A `GestureZone` around the app would take every touch of two or
  more fingers, ending the app's own pinch zoom, and set `touch-action` and
  `user-select` on the whole app. A Gesture starts at the first finger: when
  it moves before the third lands, the browser takes it, and the later
  fingers are never tracked. Pointer events are cancelled as the browser
  pans for the same reason. Passive listeners never stop the app's own
  touches.
- The column's edge is dragged with pointer events of its own, a mouse only.
  `@kestack/use-gesture` never makes a gesture from a mouse
  ([its ADR 0013](../../../../foundation/web/use-gesture/docs/adr/0013-the-mouse-never-makes-a-gesture.md)),
  and the Web Platform's Resizable needs a panel group around the app, which
  is not the Overlay's to give. A finger widens nothing: on a phone the
  Overlay is the whole screen.
- A phone has no button: a person who does not know the swipe cannot open
  DevTools there. The README and the DevTools app say it.
- What was open in the Inspector, and the Console's runs, are gone once the
  Overlay closes.
