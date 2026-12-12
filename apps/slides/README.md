# slides

A macOS desktop app for presenting in a video call: one Stage window, shared once, that plays animated Decks and switches to the live app window you focus.

## Big picture

In Meet or Zoom you share one window, the Stage, and never share again. The Stage plays a Deck. When you click into a window you marked as watched, the Stage shows a live copy of it. Press an arrow key in the Control, or pick Slides there, and the slides come back. The Stage only shows: you drive the Show from the Control. A Show can also have no Deck and only share windows.

There are three windows. The **Library** lists the Decks. The **Control** picks the windows to watch before the show, then runs it: notes, next slide, and buttons to show a window by hand. The **Stage** is the window you share. How the parts fit together is in [docs/story.md](docs/story.md), and the reasons behind the kit and the desktop side are in [docs/kit.md](docs/kit.md) and [docs/desktop.md](docs/desktop.md). The words are in [CONTEXT.md](CONTEXT.md). [ADR 0021](../../docs/adr/0021-slides-runs-whole-on-the-mac.md) explains why the app runs whole on the Mac instead of loading the live site.

A Deck is a folder of TSX Slides in `~/.local/share/kestack/slides/<deck>/` (`$XDG_DATA_HOME` is used when set). The kit in `decks/kit/` gives Motion reveals, Morph between Slides, animated text, backgrounds and three.js scenes. Every Deck is drawn on a 1920×1080 canvas. The app plays only built Decks: it serves each Deck's `dist/` folder and never compiles anything, so nothing can break mid-talk. Agents write and build Decks with the `deck` tool in `decks/tool/`. The folder carries an agent skill, `.claude/skills/slides-deck/`, written from [decks/tool/SKILL.md](decks/tool/SKILL.md), and a `./deck` shortcut to the tool in this checkout.

## Usage

### Present

```sh
cd apps/slides
pnpm package --install
```

This builds `ke slides.app`, signs it for this Mac only, and puts it in `/Applications`. Without `--install` it stays in `.package/out/`. To run from the repo instead, with the app reloading as you change it, use `pnpm dev`.

- The first run creates the Decks folder and copies in the built sample Decks from `decks/samples/`: Genesis, Abyss, Swiss, Neon, Chrome, Orbit, Kinetic and Actors.
- The app remembers the checkout it was packaged from, and the Decks folder's `./deck` runs from there. Package from a checkout that stays put, such as the main one, not a temporary worktree.
- macOS asks for Screen Recording the first time a window is listed. Allow it for Slides (or Electron, under `pnpm dev`), then restart the app. A rebuilt app may need to be allowed again.
- In the Control, pick the windows to watch, then press Open Stage. Share the Stage window in your call.
- The Deck name at the top of the Control switches to another built Deck, or to windows only, even while the Show plays. Add windows works while it plays too.
- Picking or adding a window opens it in the Control, drawn as the call will see it, with one choice. **Fit in a frame** keeps the Stage at the slides' size, or a preset such as 1280 × 720, and fits the whole window inside. **Match the window** sizes the Stage to the window; drag a corner to crop to part of it, and the Stage shrinks to the crop. Size scales it. Each window keeps its choice, so the Stage takes it whenever it shows that window. Close or Esc goes back to the slides.
- You don't resize the Stage: it takes the Slides size picked under Stage window (1280 × 720, 1600 × 900 or 1920 × 1080), or a window's frame. Its top-left corner stays put, even when that takes it past the edge of the screen.
- ← and → move through the Slides and their reveals, in the Control or on the Stage once clicked. Slides on the Stage take clicks and hovers like a web page; drag the Stage by its top edge. A window on the Stage drags from anywhere.
- Right-click the Stage to show the slides or any open watched window, and for Always on top, Follow focus, Hide and End Show. Clicking the Stage never changes what it shows.
- The Stage never moves itself, so one parked on another workspace by a window manager stays there. Decks, at the top left of the Control, opens the Library again.
- A hidden Stage sends the call no new picture. To get it out of your way, cover it with other windows instead.
- macOS only lists windows on the current Space that aren't minimised. A watched window on another Space shows again once it is back.
- With a tiling window manager, float the Stage, or it gets tiled and can't size itself. Each window keeps its own title (`Slides — Stage`), so a rule can name it. For OmniWM, in `~/.config/omniwm/settings.toml`:

  ```toml
  [[appRules]]
  bundleId = "dev.kestack.slides" # "com.github.Electron" under pnpm dev
  id = "<any new UUID>"
  layout = "float"
  titleSubstring = "Slides — Stage"
  ```

### Write a Deck

Ask an agent in the Decks folder; the skill there tells it how. It uses `./deck`, or `pnpm deck --root <folder>` from here:

```sh
./deck new "My talk"   # a new Deck from the starter
./deck dev my-talk     # hot-reloading preview at http://127.0.0.1:4711/deck/my-talk/
./deck build my-talk   # writes my-talk/dist/, which the app plays
```

The Library shows a Deck that was never built as "Not built yet", and one edited since its last build as "changed since its build". A new build replaces the Library's thumbnail at once; a Stage already playing keeps the build it opened with.

### Work on the app without a Mac window list

```sh
pnpm dev:fake
```

This opens the app in a browser at `http://127.0.0.1:4710` with fake windows. Call `fakeComputer('FocusWindow', { id: 'fake:chrome' })` in the console to act out a focus change. Run `pnpm test` and `pnpm lint` before a PR.
