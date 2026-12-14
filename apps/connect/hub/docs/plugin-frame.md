# Connect on an iPhone's Home Screen

Two limits iOS 26 sets on a web app added to the Home Screen, both seen in
the iOS Simulator and on a phone, never in Safari or on a desktop.

## The blur under the status bar

iOS draws a soft blur over the top of the app that reaches about 8px
past `env(safe-area-inset-top)`, so every page title just under the status
bar looked out of focus, in Connect and in a Plugin's frame alike. iOS
skips that blur when a fixed, opaque box covers the top edge. So the
Device draws one, `env(safe-area-inset-top)` plus 8px tall, in the page's
background. `@media (display-mode: standalone)` does not match there, so
the box is always drawn; in a browser it is a strip of background.

## A frame's safe areas

iOS hands a frame the screen's safe areas, though the frame touches
neither edge: inside Connect a Plugin's page reads 34px of
`env(safe-area-inset-bottom)` and drew that room above Connect's tab bar,
whatever its viewport asks for. Connect keeps clear of the screen's edges
itself, so a Plugin's page must not add them again; added to the Home
Screen on its own, it must.

So the page's shell marks the page `data-framed` when it is in a frame,
and the Plugin page stylesheet sets `--safe-top`, `--safe-right`,
`--safe-bottom` and `--safe-left` to 0 there. The Plugin kit's
`PageShell` pads with `var(--safe-*, env(safe-area-inset-*))`, so a page
alone falls back to the screen's safe areas. A Plugin's page pads with
these variables, never with `env()` directly, which is why the Todos
composer sits in `PageShell`'s dock instead of web-platform's `Dock`.

## The tab bar floats over an app

On a phone the Hub's tab bar floats over the foot of an app's frame
instead of sitting under it, so the frame keeps one size while the bar
slides away for an immersive view and back. A frame that grew or shrank
would move everything in the app while the view was coming in. The bar
marks itself `data-covers-frames`, and the room it takes, measured where it
rests, is part of the frame's `insets`; `screen` is the screen's own edges.

## The keyboard over a frame

A frame on iOS never sees the software keyboard: its own visual viewport
keeps its size. The Hub's does shrink, so the Hub counts the keyboard as
one more box over the frame's foot, in both `insets` and `screen`, and a
page's `--safe-bottom` lifts its Composer above it.

iOS also scrolls the Hub's document to bring a focused field into view.
The Hub's document has nothing to scroll, and a scrolled Hub moved every
frame up while the room was measured from there: after the keyboard went
down an app kept that scroll as room at its top. So while a frame is
watched the Hub scrolls straight back, and measures again on every scroll
and every change to its visual viewport.

## The pages Worker's name

The Worker on `*-plugin.<zone>` was first made by a one-off deploy whose
state never reached the shared store, so it carries the name Alchemy
gave it then. `pages.run.ts` names it exactly that, so a deploy adopts
it instead of making a second Worker the route cannot move to.
