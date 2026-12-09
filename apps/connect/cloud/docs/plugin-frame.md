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
home-indicator room above Connect's tab bar. Connect keeps clear of the
screen's edges itself, so a Plugin's page does not ask for
`viewport-fit=cover`, and every `env(safe-area-inset-*)` in it is 0.
