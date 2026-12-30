# Sidebar

How the Sidebar block behaves, and why. The swipes are in
[touch.md](./touch.md); its colors and the dim behind the drawer are in
[decisions.md](../src/ui/foundations/decisions.md).

## Parts

- `Sidebar` holds the state, and `SidebarTrigger` opens it.
- `SidebarPanel` is the one element that is a column from the breakpoint up
  and a drawer below it.
- `SidebarDrawer` is a drawer only, for a column the app draws elsewhere. It
  can be put into another element, as a drawer opened from inside a blurred
  header must be.
- `SidebarContent` is the page beside it. From the breakpoint up it is a plain
  element in the flow, beside the column.
- `SidebarSection`, `SidebarGroup` and `SidebarLink` need no `Sidebar` around
  them, so a column the app draws itself lists the same way.

## The drawer

- A swipe right from anywhere pulls the drawer out under the finger, as far
  as it has gone. Let go past 40% of its width, or on a flick, and it opens;
  short of it, it slides back. Pulled past open it gives at most `stretch` px, and springs back.
- The swipe, its springs and catching it mid-flight are use-gesture's
  `useSidebar`, the same under every effect. It needs a Gesture Zone around
  where the swipe starts.
- It travels its width, unless 85% of the screen is less.
- While open it is a modal dialog: Esc shuts it, the page under it holds
  still, and the keyboard starts on what is marked `data-autofocus`, else the
  current link, else the drawer. As it shuts, the keyboard goes back to the
  trigger, if it was inside. Shut, it is inert.
- The dim has `role="button"`, hidden from screen readers: use-gesture cancels a
  touch at the screen's edge on anything it cannot tell is pressed.
- Opening and closing it is one light tap, whichever way: the button, the dim,
  Esc, or the point in a swipe where letting go acts. Light, as it is a way
  around and not a task, where a Drawer opens firm.
- A `SidebarLink` is felt as a tab is, one light tap, and the drawer that shuts
  behind it adds none. A column beside the page is felt the same.
- ↑ and ↓, Home and End move the keyboard among its links.
- A drawer left open as the screen grows past the breakpoint is shut, or the
  page would stay held still under a column.
- It stays hidden until any of it is out, so its shadow never shows at the
  screen's edge.
- The drawer's background runs 40px past its left edge, so a pull past open
  never shows a gap. Under `stage` its surface runs on under the whole page,
  so wherever the page goes it stands on the same room.
- Under `stage` the page gets a clear outline and a hidden back face, which
  keep its edges smooth as it turns.
- In a dark theme, where no shadow shows, the drawer is the card's color, a
  step lighter than the page, so it stands apart from the dimmed page by its
  own surface.

## Effects

- Each effect maps the drawer's `progress`, 0 shut to 1 open, to transforms
  on the drawer and the page. Only `transform` and `opacity` move, so nothing
  is laid out again while a finger drags or a spring settles.
- Each effect's motion starts from the same still values, so when the effect
  changes, what the last one moved goes back instead of staying put.
- Under every effect but `overlay`, the drawer and all around the page share
  the page's own background. As the drawer opens, the screen's edges, and the
  system bars colored from them, never change.
- Under `stage`, the page shrinks to stand inside the safe area with 8px to
  spare, clear of a phone's status bar and home indicator. The safe area is
  read from a hidden element padded by the safe areas, again as the
  screen turns or resizes.
- Under `stage`, the page has no perspective while shut, so at rest it has no
  transform at all.
- Under every effect but `overlay`, the page tints as it moves aside with a
  wash of its ink, 6% in a light theme and 9% in a dark one, so its edge stays
  plain against the room around it.

## The rail

- A section's heading is a heading, not a button: the whole map is in view at
  once, and the reader finds their place by it.
- The current link is marked by a bar on its section's line, placed by its
  distance from the top of the line, so neither the page nor the list
  scrolling under it can make it jump.
- The bar slides from link to link inside a section, and appears in place the
  first time, or in a new section. A list not laid out, as a column hidden on a
  phone, places nothing, and places the bar once it is laid out.
