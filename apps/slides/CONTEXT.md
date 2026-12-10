# Slides

A macOS desktop app for presenting in a video call: one window, shared once, that plays animated Slides and switches to live app windows as the presenter works.

## Language

**Deck**:
One presentation: an ordered run of Slides, written as a small TypeScript project in its own folder under the kestack data folder.
_Avoid_: project, slideshow, presentation

**Slide**:
One animated page of a Deck, a TSX file built with Motion.
_Avoid_: screen, page

**Show**:
What one Stage plays: a Deck and its Watched Sources, or Watched Sources alone.
_Avoid_: session (the Web Platform's word), presentation, setup

**Source**:
A live window or display on this Mac that the Stage can show.
_Avoid_: screen, device, window (alone)

**Watched Source**:
A Source picked for a Show, which Follow focus switches the Stage to when it is focused. A Deck remembers its own.
_Avoid_: favourite, auto-watch, pinned

**Live Source**:
The Watched Source the Stage shows right now, chosen by Follow focus or picked by hand.
_Avoid_: active source, current window, shared source

**Follow focus**:
The Stage showing a Watched Source while it is the focused window, and going back to the Deck when the Control moves the Deck or the Stage is focused again. On by default.
_Avoid_: auto switch, auto-share

**Stage**:
The one window the presenter shares in Meet or Zoom; it shows a Slide or the Live Source, sized to fit what it shows unless that is turned off. It only shows: the Control drives it.
_Avoid_: share window, screen sharing window, presenter view

**Library**:
The window that lists every Deck and starts a Show.
_Avoid_: projects window, home, dashboard

**Control**:
The window where the presenter sets up a Show before the Stage opens and runs it while it plays.
_Avoid_: presenter view, console, configure window

**Deck Server**:
What serves the built Decks to the app, apart from the server for the app itself, and tells the Library when the Decks change. It never compiles a Deck: agents build one with the `deck` tool, and a Deck plays only once it is built.
_Avoid_: dev server, bundler, deck loader
