# Slides runs whole on the Mac

Status: accepted. An exception to [ADR 0019](0019-a-native-app-loads-the-live-site.md) for the Slides app.

A Deck is a TypeScript project in the kestack data folder (`<data>/kestack/slides/<deck>/`), written by an agent. Showing it needs the Mac itself: the list of open windows, which one has focus, and a live capture of a window. So Slides is its own Electron app and runs whole on the Mac. Its main process starts two plain file servers on `localhost`: one serves the Library, Control and Stage; the other, the Deck Server, serves each Deck's built `dist/` folder. A Deck shows in a frame and is steered by message.

The app plays only built Decks. Agents make them with the `deck` tool in the repo (`apps/slides/decks/tool`): `deck dev` previews a Deck in a browser with hot reload, and `deck build` writes its `dist/`. React, Motion, three.js and the Slides kit come from the repo, so a Deck folder needs no `node_modules`.

## Considered Options

- **A live site in the desktop shell, with a Deck Server plugin**: rejected. The app would be deployed but useless away from this Mac, and focus and capture would need a second bridge into the shell.
- **One server for the app and the Decks**: rejected. Saving a Deck file can force a full reload, and that must never reload the Control or the Stage mid-show.
- **The app compiles Decks with Vite while it runs**: tried first, then dropped. A half-written Deck could break on stage, and the app had to carry Vite, Tailwind, React and three.js. Agents write every Deck, so they build it too, and check it in a browser before it reaches the app.
- **A Deck as data (JSON or a DSL) the app renders**: rejected. It cannot hold a three.js scene or a custom animation, and agents write TSX well.

## Consequences

- Slides is never deployed. `pnpm package` builds a ke slides.app signed only for this Mac, with the sample Decks built. It carries no compiler, and records the checkout it was built from so the Decks folder's `./deck` shortcut can run the tool there. `pnpm dev` runs it from the repo.
- A Deck edited after its build plays its last build until it is built again.
- A Deck renders in its own frame at 1920×1080, scaled by the page that holds it, so Morph between Slides happens inside the Deck, never across the frame.
- macOS only lists windows on the current Space that aren't minimised, so a Watched Source on another Space can't be shown until it is back.
