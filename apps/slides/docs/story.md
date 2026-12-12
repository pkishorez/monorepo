# The story of Slides

Slides has one job: let a presenter share one window in a call, and show
whatever they need there. The window plays an animated Deck, and switches
to a live app window when the presenter clicks into it.

## One talk, followed through

A presenter opens Slides before a Meet call.

1. **The Library lists the Decks.** The Deck Server reads the built Decks
   in the Decks folder. The presenter picks one.
2. **The Control sets up the Show.** The presenter picks the windows to
   watch, then opens the Stage. Main opens the Stage window, which takes no
   focus, so the Control keeps the keys.
3. **The presenter shares the Stage in Meet,** once.
4. **The Stage plays the Deck.** Each arrow key in the Control moves to the
   next step. The Deck's kit animates it, and a World flies the camera from
   shot to shot.
5. **The presenter clicks into the browser** to show a demo. The browser is a
   watched window, so the Stage shows a live copy of it. Back in the
   Control, an arrow key brings the slides back.

Nothing compiles during the talk. An agent wrote and built the Deck before,
with the `deck` tool, and the app only plays what was built.

## The parts

```text
src          the three windows, as one Kabuki app
desktop      the Electron side: opens the windows, serves the app and Decks
decks        what a Deck is made from, and the tool that builds one
```

- **src** is the app the windows draw. Its Actors are the Library, the
  Control and the Stage, and its Services reach the desktop side: the Decks,
  the Sources, the windows, and the link between Control and Stage.
- **desktop** is what runs on the Mac: `main` opens the windows and starts
  the Deck Server, `preload` hands each page the bridge, and `build` makes
  `ke slides.app`.
- **decks** holds the `kit` every Deck imports as `@slides/kit`, the sample
  Decks, and the `tool` agents use to make, check and build a Deck.

## How they work together

`src` and `desktop` meet at one point: the bridge. `desktop/bridge.ts` says
what the page may ask of main, and on which channel. The preload puts it on
`window.slides`, and `src/app/globals.d.ts` gives the page that type. The
real Services take the bridge as `window.slides` hands it to them, so `src`
never imports from `desktop`.

The app and the Decks meet only through files. The Deck Server serves each
Deck's `dist/`, and the Stage plays it in a frame.

## The doors

`src` is a Kabuki app, and uses the Kabuki preset's doors only. There are no
named doors and no exceptions. `desktop` and `decks` are not checked by
Monoverse.

## More

- Why the kit moves as it does: [docs/kit.md](./kit.md).
- Why the desktop side works as it does: [docs/desktop.md](./desktop.md).
- What a Show cannot do: [docs/limits.md](./limits.md).

## Where a change goes

| A change like this                          | goes here                   |
| ------------------------------------------- | --------------------------- |
| The Control shows a new choice for the Show | `src/app/control`           |
| The Stage draws a window differently        | `src/app/stage`             |
| The page asks main for something new        | `desktop/bridge.ts`, `main` |
| A new kind of animation for every Deck      | `decks/kit`                 |
| `deck build` writes something new           | `decks/tool`                |
| The packaged app signs differently          | `desktop/build`             |
