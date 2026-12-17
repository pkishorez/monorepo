# A renderer is a folder over a shared half

**Status:** accepted

Amends [ADR 0047](0047-values-and-types-have-separate-paths.md) and [ADR 0058](0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md): their paths for routing, Start and the PWA.

Kabuki drew only with React, and React was in every Part above core. But little of what those Parts do is drawing. Which Instance draws again, what an Outlet shows, when a Link takes a click, how a page is drawn at the build, how a Service Worker updates: none of it is React's, and a second view library would have had to copy it.

So `src/` has three levels above core. **`shared/`** holds all that decides, `app`, `routing`, `start` and `pwa`, and imports no view library, not even as a type. **`renderers/<name>/`** holds what draws, with the same four folders, and no renderer imports another. React's is about a tenth of the code above core. `monoverse.json` refuses anything else.

**What an app imports says who draws.** The paths with no renderer in them are React-free: `/routing`, `/start/static`, `/pwa` and `/app`, beside core's. What draws is under the renderer's name: `@kestack/kabuki/react`, `/react/routing`, `/react/start`, `/react/start/vite`, `/react/pwa`. An Actor, a Route file or a `static.server.ts` names no renderer, so it stays as it is when the app changes its own.

**`Router` is at both `/routing` and `/react/routing`.** The first has what an Actor and a Route file need: `define`, the Adapters and the Commands that move. The second is the same with `mount`, `Outlet`, `Link`, `useRouter` and `useBlocker`, so a file that draws imports one `Router`, not two.

**A renderer hands the shared half a few functions.** `rendererWith` asks how to draw an app, its `loading` and its Document as HTML. `bootWith` asks how to hydrate and how to draw fresh. `startWith` asks for the paths of the modules the generated entries import. The Document's own tags are data, so a renderer prints them as it prints its own, and one that writes text prints them with `htmlOf`.

**One suite says what every renderer does**, in `src/renderers/tests/`, over a small adapter each renderer writes. How one is added is in [renderers.md](../renderers.md).

`react` and `react-dom` are optional peers, as every renderer's library is.

## Considered Options

- **`start({ renderer: react() })`**: rejected. An option is read when the build runs, so every renderer's modules would have to be reachable from the one plugin, and the types of `Start.app` could not follow it. An import is checked, and carries only what it names.
- **A package for each renderer**: rejected for now. They would be released together with Kabuki every time, and the shared half would have to be published as a promise to them. A folder with its own paths costs an app nothing it does not import.
- **The old paths kept as aliases of React's**: rejected. `/routing` with React in it is what an Actor must not import.
- **One set of hooks and components over an abstract `h`**: rejected. Each library would be written as the weakest of them, and React apps would pay for the layer. Where a library decides for itself, such as how a thrown error or a late View is caught, its renderer says it.

## Consequences

- Every import of `Start`, `start`, `PwaProvider` and the PWA's hooks, and of a `Router` that mounts or draws, moves to `/react/…`. The app's types, `AppRuntime` and the rest, and `registry` move to `/app`.
- `updateToNewest`, `pwaHead` and the PWA's services need no renderer, and stay at `/pwa`.
- A Link reads its preloading from what it last drew, and `useRouter` gives the same move functions for as long as the app is drawn. Nothing else an app sees of React has changed.
- A type a renderer's layout is given follows its Route through `this['Match']`, in the one interface where a renderer says what its tree may hold.
