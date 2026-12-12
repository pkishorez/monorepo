# Why the desktop side works as it does

`desktop/` is the Electron side of Slides: `main` opens the three windows
and serves the app and the Decks, `preload` hands each page the bridge, and
`build` bundles and packages the app. This page holds the reasons behind
its choices.

## Windows

- **The Stage only shows.** It opens behind nothing and takes no focus, so
  the Control keeps the keys.
- **The Stage keeps its own title.** A page's `<title>` would rename the
  window, and window managers match the Stage by its title.
- **Only the Stage's size changes.** Its top-left corner stays where it is,
  even past the edge of the screen. A window manager such as OmniWM parks a
  window on another workspace by moving it off screen; moving the Stage
  would undo that.
- **Pinned means above everything.** While pinned, the Stage is above every
  window, on every Space, and over full-screen apps.
- **The Stage's right-click menu** is the one way to steer it from itself.
  Each pick goes to the Control, which owns the Show's choices. Always on
  top, as chosen in the Control, is kept for the next Stage.
- **Window names are kept.** get-windows sometimes comes back empty, so each
  window keeps the last app name it had.

## Folders

- **The Decks folder is the same however the app starts.** Opened from the
  Dock or Finder, the app does not see the shell's environment, so it asks
  the login shell once for `XDG_DATA_HOME`. With no answer, it uses
  `~/.local/share/kestack/slides`.
- **The app finds its own folder** by walking up to the nearest
  `package.json`: two up in the repo, one up from the bundle.
- **The `deck` tool lives in the repo, never in the app.** Run from the repo,
  it is this checkout. Packaged, it is the checkout `pnpm package` recorded,
  if that is still there. A copied app with no repo beside it gets no
  `./deck` shortcut in the Decks folder. The Decks folder's editor config
  points at the repo's toolchain, with absolute paths and no `baseUrl`
  (newer TypeScript refuses it), so React, three and their types come from
  the repo.
- **Bare imports in a Deck resolve from this app,** since the Decks folder
  has no `node_modules`.

## Servers

- **The Deck Server never compiles.** It serves plain files from each Deck's
  `dist/`, the list of Decks, and a stream that says when the list changes.
  A Deck plays only once `deck build` has written it. The Vite cache and the
  build's scratch files sit under `.slides`, and never change the list.
  Without watching, the list stays as it was when the app opened.
- **The browser build runs its own Deck Server** beside `vite dev`. The
  desktop app starts one itself (`SLIDES_DECK_SERVER=outside`) and tells the
  page where it is through the bridge.
- **The UI server tries the same port first,** so the origin, and what the
  page keeps in `localStorage`, stays the same. Every path that is not a
  file gets `index.html`, so the app's routes load.
- **Packaged, the pages are built** into `.desktop/ui`. From the repo, Vite
  serves them and reloads on save.
- **Tests run without `vite.config.ts`,** whose plugin would start the Deck
  Server.

## Packaging

- **The app carries no Vite, React or three.js** at runtime: only its own
  bundled code, get-windows, and the sample Decks, built at packaging time.
- **It is signed with a certificate when one exists.** macOS keeps Screen
  Recording for a signed app by its bundle id and certificate. An ad-hoc
  signature is only a hash of the code, so every rebuild would need to be
  allowed again. `SLIDES_SIGN_IDENTITY` picks a certificate; otherwise the
  first Developer ID or Apple Development one in the Keychain is used, and
  ad-hoc only when there is none.

## Debugging

Run `electron --inspect .desktop/main.mjs` with `SLIDES_DEBUG=1` to poke at
the windows from an inspector.
