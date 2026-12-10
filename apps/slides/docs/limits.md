# Limits the code cannot show

What the browser, Electron or macOS decide for Slides, and how the app works around each.

## The Stage

- The Stage only shows. Its content takes no pointer or key, so the Control keeps the keys. A thin strip along its top edge is a drag region, so the window still moves.
- A drag region swallows the mouse, so the right-click menu opens from anywhere on the Stage but that strip.
- The Stage opens with `showInactive` and is never focused by the app. macOS gives a window focus only when the person clicks it.
- Fit to what it shows changes only the Stage's size. A window manager such as OmniWM parks a window on another workspace by moving it off screen, so a Stage that is not whole on one display keeps its corner instead of being pulled back.
- Every window keeps the title main gives it (`Slides — Stage`); the page's `<title>` is ignored, so a window manager rule can name the Stage.
- A hidden or minimised window sends no frames to a screen capture, so the call freezes. A covered window keeps streaming.
- Main keeps Always on top between Stages, so the Control sends it whether or not a Stage is open.

## The fake world

- `pnpm dev:fake` runs in a browser, which can open the Stage as a popup but cannot pin or hide it, nor give it a right-click menu. Those do nothing there.
- The fake keeps no memory between reloads.

## Decks

- The desktop app tells each page where the Deck Server is through the preload bridge. The browser build knows it at build time instead (`__DECK_ORIGIN__`).
- A Deck frame moves between slides by `postMessage`; it reloads only for a new Deck or a new build.
- Slide titles, notes and steps come from the Deck itself once its frame is ready, so the Control knows them only after the first load.
