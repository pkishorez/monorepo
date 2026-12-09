# The Plugin frame on iOS

On iOS 26, a web app opened from the Home Screen draws a soft blur under
the status bar over every scrolling area that starts at the top of the
screen. A Plugin's frame starts just under the status bar, and a frame
whose root can scroll is such an area, so iOS blurred the top strip of
every Plugin's page, about one status bar tall.

So the frame's root never scrolls: the frame has `scrolling="no"`, and
the page's `html` and `body` hide their overflow. Only the page's own
lists scroll, below its bar.

In a Home Screen app, iOS also hands the frame the screen's safe areas
when its page asks for `viewport-fit=cover`, though the frame touches
neither the status bar nor the home indicator: the page drew 34px of
home-indicator room above Connect's tab bar. Inside Connect, Connect
keeps clear of the screen's edges itself. So a Plugin's page asks for
`viewport-fit=cover` only when it is the top page, added to the Home
Screen as an app of its own; in Connect's frame every
`env(safe-area-inset-*)` in it is 0.

## The pages Worker's name

The Worker on `*-plugin.<zone>` was first made by a one-off deploy whose
state never reached the shared store, so it carries the name Alchemy
gave it then. `pages.run.ts` names it exactly that, so a deploy adopts
it instead of making a second Worker the route cannot move to.
