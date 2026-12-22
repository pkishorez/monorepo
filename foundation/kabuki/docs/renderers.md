# Adding a renderer

A renderer draws a Kabuki app with one view library. Everything that is not drawing is in `src/shared/`, which imports no view library, and a renderer is a thin folder over it: `src/renderers/<name>/`. React's is the one to read beside this page.

```
src/core, src/fake      Actors, the Runtime, scenes
src/shared/app          an app's Runtime, its names, what a View reads
src/shared/routing      the URL tree, the Router, what a mounted tree shows
src/shared/start        the build, the pages, booting
src/shared/pwa          the Service Worker and what the page knows of it
src/renderers/<name>    drawing, and nothing else
```

`core ← shared ← renderers`, and no renderer imports another. `monoverse.json` refuses anything else, a view library imported outside `src/renderers/` included.

[Direct](./direct.md) uses the browser DOM itself. It implements the View and routing paths and runs the browser subset of the shared tests. The Start, server, hydration, lazy View and PWA sections below apply to the other renderers.

## The files

`package.json` already names these, for each renderer:

| File                | Path                     | Exports                                                                                                                                   |
| ------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `view/public.ts`    | `@kestack/kabuki/<name>` | `View` (`make`, `lazy`, `preload`, `app`), `Kabuki`, and how a View reads its Children (`useChild`, `useChildren`) and whether it is live |
| `view/types.ts`     | `…/<name>/types`         | `ViewProps`, `ViewPropsOf`, `ViewOf`, `LazyView`, `Handle`, `ChildData`, `Drawing`, `AppProps`, `KabukiProps`                             |
| `routing/public.ts` | `…/<name>/routing`       | `Router`: the shared one, spread, with `mount`, `Outlet`, `Link`, and the Router and a blocker as a View reads them                       |
| `routing/types.ts`  | `…/<name>/routing/types` | `LinkProps`, `Routed`                                                                                                                     |
| `start/public.ts`   | `…/<name>/start`         | `Start` (`app`, `Head`, `Scripts`, `Document`, the running app) and `boot`                                                                |
| `start/types.ts`    | `…/<name>/start/types`   | `AppOptions`, `DocumentProps`, `StartApp`                                                                                                 |
| `start/server.ts`   | `…/<name>/start/server`  | `makeRenderer`, `serveCdn`                                                                                                                |
| `start/vite.ts`     | `…/<name>/start/vite`    | `start`, `cloudflare`                                                                                                                     |
| `pwa/public.ts`     | `…/<name>/pwa`           | The provider, the status, install, online, storage, display mode, and the head tags                                                       |

Name a thing as React's is named when it is the same thing; where the library says it another way, such as a directive, follow the library.

Each library is an optional peer dependency, and its folder is the only one that imports it. `start/vite.ts` runs in Node while a config loads, so it imports nothing but `src/shared/start/vite`.

## Views

`src/shared/app/index.ts` has what a View needs.

- `Reading` is how a View draws one Instance, and only when it must. Make one for each draw, `new Reading(instance)`, and hand the View `reading.self(own)`: the Instance as it is now, with what the library adds. It remembers which fields the View reads, and `reading.stale` says whether one of those has changed. Look on each `instance.subscribe`, and draw again only then. It keeps the last data once the Instance stopped.
- `drawnOf(instance)` is the whole Instance as it is now, the same object until anything in it changes. It is what `Reading` is made from; use it alone only for what is drawn on any change, such as a Router.
- `keyOf(instance)` keys an Instance's drawing. A Child made again under the same Path is another Instance, so it is drawn fresh.
- `ViewProps<A, Own>` types what a View is handed. `Own` is what the library adds: React's is `root`, the `ref` and `style` a parent animates by.
- `childReader()` reads Children for one place in a View. `one(handle, select)` and `all(handles, select)` give the same answer until what is picked changes, so compare with the last and draw again only when it is another. `follow(handles)` is the `subscribe` for it. Keep one reader for each place, for as long as it is drawn.
- `codeOf(load)` loads a lazy View's module once. `asLazy(View, actor, code, options)` makes the View findable by its id. Tell `onLazyView` each time a lazy View is drawn. `preload` is shared as it is.
- `placed(instance, place)` says where an Instance is drawn. Call it as a View's drawing appears, and what it returns as it goes. A `Place` is `boxes()`, where it is now as plain `{ x, y, width, height }` in the surface's own unit, px on a page and cells in a terminal, and `reveal()`, which brings it into sight. `placesOf(instance)` reads them back, so DevTools can point at an Instance whatever draws it, and knows no library. React's is a `ref` on a Fragment around what the View draws, which adds no element: a View of many rows has a box for each, and one that draws nothing has none. It needs React 19.3; before it, no View says where it is. A renderer that leaves it out still works: DevTools then shows its Instances with nothing to point at.
- `drawingOf(actor, of, view?)` gives `{ runtime, live, view }` for a Runtime or a Snapshot, for `Kabuki`. `live` is false at a past Snapshot: nothing may touch the page around the app then. `view` is there only for an Actor opened alone.
- `createApp(view, setup)` is all of `View.app` but the drawing. `mount(saved)` counts one drawing on the page and returns how to let it go: call it after the first draw, never on a server. `drawing(saved)` is what to draw now, its root with `drawing.view` when there is one, else the app's View: an Actor a Scene opened alone; `app.subscribe` says when to look again. `version()` is a new object after each change, for a View that reads `app`.

## Routes

`src/shared/routing/mount/index.ts` joins the Routes to Actors and says what each place shows.

- `interface Parts extends TreeParts` says how this library writes a layout, an error View, a not-found View and a pending element. `layout` is typed with `this['Match']`, which each Route fills with its own.
- `mountRoutes<Parts, RouteView>(routes, tree, defaultError, viewOf)` builds the tree once. `viewOf(route)` draws one Route: `route.written.view`, else `route.written.layout` around the Outlet, else the Outlet alone. Make the Router's View from `mounted.router`, and assign it `mounted.own`.
- `frameOf(mounted, send, shown)` is made once for each drawing of the app: `moves`, `retry`, `navigating(model)` and `state(model)`, which is what `useRouter` gives. `shown.current` is the Model last drawn; the renderer sets it before each draw.
- `outletOf(route, props, children)` says what an Outlet shows: `Nothing` (its fallback), `NotFound`, `Failed`, `Pending` or `Child`. Read `props` and `children` where a change draws the Outlet again. A View that throws shows its Route's `error` too, and that is the library's to catch.
- `linkOf(frame, model, options)` gives a Link's `href`, whether it is `active`, and `click(event, target)`, which takes a plain click and leaves any other to the browser. `linkPreload(now)` has one field for each listener to add, `watch(element)` for `preload: 'viewport'`, and `stop()` for when the link goes.
- After each draw of a live app: `writeHead(head)` when `headOf(routes, model).key` has changed, and `scrollKeeper(shown).settle(model, navigating)` before the browser paints. `listen()` saves the scroll as the page closes.
- A blocker is `register({ when, show })`, with `askBeforeClose()` while `when` is `true`. Both are in `routing/router`.
- `warnNoOutlet(route)` after a View with a Route under it is drawn and never drew its Outlet, and `outsideMount(what)` for a Link or an Outlet drawn where no app is mounted.

## Start

An app chooses its renderer by what it imports, never by an option.

- `start/app`: `partsFrom(options)` is `Start.app`. `headTagsOf` and `scriptTagsOf` are the Document's tags as data, and `htmlOf` prints them for a renderer that writes its Document as text.
- `bootWith({ app, hydrate, draw })` is `boot`. `app(parts, setup, running)` is the app with its `around`; `running` is for `Start.useRuntime`. `hydrate` takes over the HTML in `#root` and keeps its nodes; `draw` replaces whatever is there. Both return `redraw` and `unmount`.
- `rendererWith({ app, loading, document })` is `makeRenderer`, and `cdnWith(makeRenderer)` is `serveCdn`. `app(parts)` is asked once, and what it returns draws one page: its HTML, as `hydrate` will take it over, and the ids of the lazy Views it drew. `loading` and `document` are HTML that is never hydrated. Every lazy View is loaded before a page is drawn, so drawing may be synchronous.
- `startWith({ client, server, prebundle })` is `start` in `start/vite.ts`: the two paths the generated modules import, and what Vite must prebundle before it has read the app.

## The PWA

`src/shared/pwa/page/index.ts` has it.

- `startPwa(started)` registers the Service Worker and returns how to stop: call it once the provider is on the page. `pwaActions(pwa)` is what there is to do, before it has started too.
- `online`, `displayMode`, `install` and `storagePersistence` are each built when first asked for, and kept: `now()`, else `start(built)`.
- `followRef(ref, changed)` follows a `SubscriptionRef`; read it with `SubscriptionRef.getUnsafe`.
- `pwaIncluded()` says whether the app is one: `Start.app` then puts the provider around it, unless the app gives an `around`.

## The suite every renderer passes

`src/renderers/tests/` says once what an app may count on, whichever renderer draws it. A renderer hands `conformance(…)` a `RendererUnderTest` from its own `tests/conformance.test.tsx`, or `tests/conformance.dom.test.ts` where there is no JSX, and passes all of it. What only one library has, such as React's StrictMode and Framer Motion, is tested in that renderer's folder.

| Field                 | What it is                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| `views`               | The Views below, written as that library's apps write theirs                                               |
| `routed.app`          | `routes` of `fixture/routes.ts`, mounted, each Route drawn as below                                        |
| `routed.bare`         | `bareRoutes`, mounted: Top's View draws no Outlet                                                          |
| `app(view, setup)`    | `View.app`, then given `{ fallback, saved, onLazyView }`: something to mount                               |
| `lazyTicker(options)` | A lazy View of `Ticker`, `<output>{count}</output>`, whose code waits for `held`                           |
| `preload`             | `View.preload`                                                                                             |
| `kabuki(of, view)`    | `Kabuki`, of a Runtime or a Snapshot                                                                       |
| `html(node)`          | What a server sends, its lazy Views loaded before                                                          |
| `mount(host, node)`   | Draws in an empty element, before it returns, and gives `redraw` and `unmount`                             |
| `hydrate(host, node)` | Takes over what `html` drew of the same node                                                               |
| `flush(work)`         | Does `work`, then waits until all it changed is on the page                                                |
| `start`               | `boot`, `makeRenderer`, and `app(name)`: `Start.app` of `routed.app`, loading `<p class="splash">Loading…` |
| `pwa()`               | Inside the provider, `<output>{status tag} {online}</output>`                                              |

Each View calls `drew(self)` first, every time it draws.

| View       | Of         | Draws                                                                                                                                   |
| ---------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `counter`  | `Counter`  | `<output>{count}</output>`                                                                                                              |
| `list`     | `List`     | `<h2>{title}</h2>`, the header's View (`<h1>{clicks}</h1>`), and a `<ul>` of each row's, keyed: `<li data-selected>{text}:{bumps}</li>` |
| `holding`  | `List`     | A `<ul>` of the View of each of `holding(children.rows)`, stopped ones too                                                              |
| `summing`  | `List`     | `bumps:{the sum of every row's bumps}`, the rows read with no selector                                                                  |
| `picking`  | `List`     | `busy:{whether the header has over 1 click} {each row's selected, joined by commas}`, each picked with a selector                       |
| `shelf`    | `Shelf`    | For each of `holding(children.lists)`, a View that draws `{title} {the header's clicks, or gone} {each row's text, joined}`             |
| `lamp`     | `Lamp`     | The shade's View, the header's, while there is one                                                                                      |
| `editor`   | `Editor`   | An `<input>` with the draft, then `editing`, or `saving since {since}`                                                                  |
| `greeting` | `Greeting` | `{status}:{value}` of its data entry `hello`                                                                                            |
| `page`     | `Page`     | The Ticker View it is given, inside `<main>`                                                                                            |

| Route    | Draws                                                                                                                                                                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The root | In `<main>`: an `<output>` with `data-navigating`, `data-back`, `data-forward` and `data-title` from the Router, reading `{Route} {the last move's kind}`, or `lost {path} {kind}`; a `<button>` reading `clicked {clicks}` that Sends `Clicked`; an Outlet, its fallback `index`. It sets `seen.blocker` to a blocker of `() => seen.blocks` |
| Home     | `home`, and Links reading `settings`, `hello` (a post) and `lab`                                                                                                                                                                                                                                                                              |
| Projects | `project {id}`, and an Outlet, its fallback `project index`; Task reads `task {task}`, and Files `files by {sort}`                                                                                                                                                                                                                            |
| Blog     | A layout: `blog of {how many posts}`, then its Children; pending, `loading blog`                                                                                                                                                                                                                                                              |
| Post     | `<article>{title}</article>`; pending, `loading post`; its error View, a `<button>` that retries, reading `failed: {message}`                                                                                                                                                                                                                 |
| Settings | `settings {tab}`, and an `exact` Link to itself reading `here`                                                                                                                                                                                                                                                                                |
| Lab      | A lazy View with the id `lab`, reading `the lab`                                                                                                                                                                                                                                                                                              |
| Broken   | Throws `seen.breaks` while there is one, else reads `mended`; the error View of Post                                                                                                                                                                                                                                                          |

## Preact

Preact's renderer is its own folder, written against `preact/hooks` and `preact/compat`, with `/* @jsxImportSource preact */` at the top of each file with JSX. An app then needs no alias, and one page may hold React and Preact apps side by side.

React's files split in two, and the halves are treated differently.

- **What is hooks alone** is in `src/renderers/hooks/`, as functions of the hooks it uses: `viewHooks({ useDrawing, useRef, useSyncExternalStore })`. Each of the two folders binds it once, in its own `hooks.ts`, and says there what each hook does, since that is what an editor shows. The folder imports no library. Each Part imports its own file of it, never one index of all, so a View does not load the PWA.
- **The files that draw**, the rest, are Preact's own. That is where the two differ: what a parent may hand a View's root, the DOM's own event types, `render` and `hydrate` in place of a root object, `preact-render-to-string`, and how a lazy View waits.

Where Preact is not React:

- **`preact/compat` is there for `Suspense`.** Only it lets a late View wait for its code, and keep what a server drew of it until then. `memo` and `useSyncExternalStore` come from the same file. Loading it turns on compat's own rules for the whole page: `onChange` on a text field is heard as `onInput`.
- **A lazy View throws its own wait**, and does not use compat's `lazy`. Preact keeps the component that waited, so one that drew `lazy` first and its View later would be drawn afresh, losing its state, the next time its parent is drawn.
- **A View that throws stops the page a server draws.** React sends the Route's pending element and lets the browser try.
- **`act` holds every draw until its work ends**, so a test that waits inside one `act` for the page to change waits forever. Wait in many short ones.

An alias of `react` to `preact/compat` in an app's build was not taken: each app would have to set it, in Vite, its tests and its Worker, and everything else in the app would be moved to Preact with it. A build step that rewrites React's compiled files was not either: apps in this repo read Kabuki's source, where there would be nothing to read.

## Lit and Snabbdom

Neither has components, hooks or context, so each renderer has a small piece that stands for a View where it is drawn: `Placed`, a lit directive, and `Part`, which a plain Snabbdom node stands for among its parent's children. That node has the fields of the View's root only while Snabbdom makes or removes the element; between, it has none to compare, so a parent passes over it. Both keep what the View read, follow it while it is on the page, and draw that View alone.

- **The app is found from where a View stands**, never from a global: Lit walks up the Instances from `self`, Snabbdom up the Parts.
- **They draw in a microtask**, parents first. Drawing inside `send` would draw a View once for each Message of a burst, and a Child its parent is about to drop.
- **They have no `root`.** Neither library has an element to hand a ref and a style to before it is made.
- **Snabbdom's parts are imported by file**, never from `snabbdom`, whose entry reads `window`; so its style module and its printing of HTML are Kabuki's own.
- **A lit View is a template around its directive**, never the bare directive. lit's `repeat` does not tell a directive that is a whole item that the item went, so each removed row would stay in memory, still following its Instance.
- **`lit/start/vite.ts` picks lit's server build by hand**: a Worker's build asks for `browser` files, which need a DOM.
